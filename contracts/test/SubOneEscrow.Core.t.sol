// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SubOneEscrowTestBase} from "./SubOneEscrow.Base.t.sol";
import {SubOneEscrow} from "../SubOneEscrow.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract SubOneEscrowCoreTest is SubOneEscrowTestBase {
    // ---------- deployment ----------
    function test_Constructor_SetsState() public view {
        assertEq(escrow.owner(), owner);
        assertEq(escrow.arbiter(), arbiter);
        assertEq(escrow.feeRecipient(), feeRecipient);
        assertEq(address(escrow.usdc()), USDC);
        assertEq(escrow.feeBps(), 50);
        assertEq(escrow.autoReleasePeriod(), 30 days);
        assertEq(escrow.jobCounter(), 1);
    }

    function test_Constructor_RevertsZeroOwner() public {
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        new SubOneEscrow(address(0), arbiter, feeRecipient);
    }

    function test_Constructor_RevertsZeroArbiter() public {
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        new SubOneEscrow(owner, address(0), feeRecipient);
    }

    function test_Constructor_RevertsZeroFeeRecipient() public {
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        new SubOneEscrow(owner, arbiter, address(0));
    }

    // ---------- createJob ----------
    function test_CreateJob_HappyPath() public {
        uint256 t0 = block.timestamp;
        uint256 balBefore = usdc.balanceOf(client);
        uint256 id = _create();
        assertEq(id, 1);
        assertEq(escrow.jobCounter(), 2);
        assertEq(usdc.balanceOf(address(escrow)), AMOUNT);
        assertEq(usdc.balanceOf(client), balBefore - AMOUNT);

        SubOneEscrow.Job memory j = escrow.getJob(id);
        assertEq(j.jobId, id);
        assertEq(j.client, client);
        assertEq(j.freelancer, freelancer);
        assertEq(j.amount, AMOUNT);
        assertEq(j.createdAt, t0);
        assertEq(j.autoReleaseAt, t0 + 30 days);
        assertEq(j.feeBpsAtCreation, 50);
        assertEq(uint8(j.status), uint8(SubOneEscrow.JobStatus.Active));
        assertEq(j.description, "desc");
        assertEq(j.paymentRef, REF);

        assertEq(escrow.getJobsByClient(client).length, 1);
        assertEq(escrow.getJobsByClient(client)[0], id);
        assertEq(escrow.getJobsByFreelancer(freelancer)[0], id);
    }

    function test_CreateJob_EmitsJobCreated() public {
        vm.expectEmit(true, true, true, true, address(escrow));
        emit SubOneEscrow.JobCreated(1, client, freelancer, AMOUNT, block.timestamp + 30 days, "desc", REF);
        vm.prank(client);
        escrow.createJob(freelancer, AMOUNT, "desc", REF, 0);
    }

    function test_CreateJob_CustomDaysSetsAutoReleaseAt() public {
        uint256 id = _createFor(client, freelancer, AMOUNT, 7);
        assertEq(escrow.getJob(id).autoReleaseAt, block.timestamp + 7 days);
        id = _createFor(client, freelancer, AMOUNT, 90);
        assertEq(escrow.getJob(id).autoReleaseAt, block.timestamp + 90 days);
        id = _createFor(client, freelancer, AMOUNT, 1);
        assertEq(escrow.getJob(id).autoReleaseAt, block.timestamp + 1 days);
    }

    function test_CreateJob_ZeroCustomDaysUsesDefaultPeriod() public {
        vm.prank(owner);
        escrow.setAutoReleasePeriod(10);
        uint256 id = _createFor(client, freelancer, AMOUNT, 0);
        assertEq(escrow.getJob(id).autoReleaseAt, block.timestamp + 10 days);
    }

    function test_CreateJob_RevertsCustomDaysAbove90() public {
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.InvalidAutoReleaseDays.selector);
        escrow.createJob(freelancer, AMOUNT, "d", REF, 91);
    }

    function testFuzz_CreateJob_CustomDaysBounds(uint256 d) public {
        d = bound(d, 0, 200);
        vm.prank(client);
        if (d > 90) {
            vm.expectRevert(SubOneEscrow.InvalidAutoReleaseDays.selector);
        }
        escrow.createJob(freelancer, AMOUNT, "d", REF, d);
    }

    function test_CreateJob_RevertsSelfPayment() public {
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.SelfPayment.selector);
        escrow.createJob(client, AMOUNT, "d", REF, 0);
    }

    function test_CreateJob_RevertsZeroFreelancer() public {
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        escrow.createJob(address(0), AMOUNT, "d", REF, 0);
    }

    function test_CreateJob_RevertsZeroAmount() public {
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.ZeroAmount.selector);
        escrow.createJob(freelancer, 0, "d", REF, 0);
    }

    function test_CreateJob_DescriptionLengthBoundary() public {
        bytes memory ok = new bytes(200);
        for (uint256 i; i < 200; i++) ok[i] = "a";
        vm.prank(client);
        escrow.createJob(freelancer, AMOUNT, string(ok), REF, 0);

        bytes memory tooLong = new bytes(201);
        for (uint256 i; i < 201; i++) tooLong[i] = "a";
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.DescriptionTooLong.selector);
        escrow.createJob(freelancer, AMOUNT, string(tooLong), REF, 0);
    }

    function test_CreateJob_RevertsWithoutAllowance() public {
        address poor = makeAddr("poor");
        usdc.mint(poor, AMOUNT);
        vm.prank(poor);
        vm.expectRevert();
        escrow.createJob(freelancer, AMOUNT, "d", REF, 0);
    }

    // ---------- markComplete ----------
    function test_MarkComplete_HappyPath() public {
        uint256 id = _create();
        vm.expectEmit(true, false, false, false, address(escrow));
        emit SubOneEscrow.JobCompleted(id);
        vm.prank(freelancer);
        escrow.markComplete(id);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Completed));
    }

    function test_MarkComplete_RevertsNonFreelancer() public {
        uint256 id = _create();
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.NotFreelancer.selector);
        escrow.markComplete(id);
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.NotFreelancer.selector);
        escrow.markComplete(id);
    }

    function test_MarkComplete_RevertsIfAlreadyCompleted() public {
        uint256 id = _create();
        vm.startPrank(freelancer);
        escrow.markComplete(id);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.markComplete(id);
        vm.stopPrank();
    }

    function test_InvalidJobIdReverts() public {
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.getJob(0);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.getJob(1);
        vm.prank(freelancer);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.markComplete(99);
    }

    // ---------- release ----------
    function test_Release_ActiveHappyPathWithFee() public {
        uint256 id = _create();
        uint256 fee = _fee(AMOUNT, 50);
        assertEq(fee, 5e6); // 0.5%
        vm.expectEmit(true, true, false, true, address(escrow));
        emit SubOneEscrow.JobReleased(id, freelancer, AMOUNT - fee, fee);
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - fee);
        assertEq(usdc.balanceOf(feeRecipient), fee);
        assertEq(usdc.balanceOf(address(escrow)), 0);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_Release_CompletedHappyPath() public {
        uint256 id = _create();
        vm.prank(freelancer);
        escrow.markComplete(id);
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
    }

    function test_Release_FeeSnapshotUnaffectedByLaterFeeChange() public {
        uint256 id = _create();
        vm.prank(owner);
        escrow.setFee(200, feeRecipient);
        assertEq(escrow.getJob(id).feeBpsAtCreation, 50);
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(feeRecipient), _fee(AMOUNT, 50));
        assertEq(usdc.balanceOf(freelancer), AMOUNT - _fee(AMOUNT, 50));

        // new job uses the new fee
        uint256 id2 = _create();
        assertEq(escrow.getJob(id2).feeBpsAtCreation, 200);
    }

    function test_Release_FeeGoesToCurrentFeeRecipient() public {
        uint256 id = _create();
        address newRecipient = makeAddr("newRecipient");
        vm.prank(owner);
        escrow.setFee(50, newRecipient);
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(newRecipient), _fee(AMOUNT, 50));
        assertEq(usdc.balanceOf(feeRecipient), 0);
    }

    function test_Release_ZeroFeeJobPaysFullAmount() public {
        vm.prank(owner);
        escrow.setFee(0, feeRecipient);
        uint256 id = _create();
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT);
        assertEq(usdc.balanceOf(feeRecipient), 0);
    }

    function test_Release_RevertsNonClient() public {
        uint256 id = _create();
        vm.prank(freelancer);
        vm.expectRevert(SubOneEscrow.NotClient.selector);
        escrow.release(id);
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.NotClient.selector);
        escrow.release(id);
    }

    function test_Release_RevertsTwice() public {
        uint256 id = _create();
        vm.startPrank(client);
        escrow.release(id);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.release(id);
        vm.stopPrank();
    }

    function test_Release_RevertsWhenDisputed() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.release(id);
    }

    // ---------- autoRelease ----------
    function test_AutoRelease_RevertsBeforeTime() public {
        uint256 id = _create();
        skip(30 days - 1);
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.AutoReleaseNotReady.selector);
        escrow.autoRelease(id);
    }

    function test_AutoRelease_WorksAtExactTimeByAnyone() public {
        uint256 id = _create();
        skip(30 days);
        vm.expectEmit(true, true, false, true, address(escrow));
        emit SubOneEscrow.JobReleased(id, freelancer, AMOUNT - 5e6, 5e6);
        vm.prank(stranger);
        escrow.autoRelease(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_AutoRelease_CompletedJobAfterCustomPeriod() public {
        uint256 id = _createFor(client, freelancer, AMOUNT, 3);
        vm.prank(freelancer);
        escrow.markComplete(id);
        skip(3 days - 1);
        vm.expectRevert(SubOneEscrow.AutoReleaseNotReady.selector);
        escrow.autoRelease(id);
        skip(1);
        escrow.autoRelease(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
    }

    function test_AutoRelease_RevertsOnReleasedOrDisputed() public {
        uint256 id = _create();
        _dispute(id);
        skip(31 days);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.autoRelease(id);

        uint256 id2 = _create();
        skip(31 days);
        escrow.autoRelease(id2);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.autoRelease(id2);
    }

    // ---------- admin: setFee / setArbiter / setAutoReleasePeriod ----------
    function test_SetFee_HappyPathAndEvent() public {
        address newRecipient = makeAddr("nr");
        vm.expectEmit(false, false, false, true, address(escrow));
        emit SubOneEscrow.FeeUpdated(50, 200, feeRecipient, newRecipient);
        vm.prank(owner);
        escrow.setFee(200, newRecipient);
        assertEq(escrow.feeBps(), 200);
        assertEq(escrow.feeRecipient(), newRecipient);
    }

    function test_SetFee_RevertsTooHighAndZeroRecipient() public {
        vm.startPrank(owner);
        vm.expectRevert(SubOneEscrow.FeeTooHigh.selector);
        escrow.setFee(201, feeRecipient);
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        escrow.setFee(10, address(0));
        vm.stopPrank();
    }

    function test_SetFee_OnlyOwner() public {
        address[3] memory callers = [arbiter, client, stranger];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, callers[i]));
            escrow.setFee(10, feeRecipient);
        }
    }

    function test_SetArbiter_HappyPathAndEvent() public {
        address newArb = makeAddr("newArb");
        vm.expectEmit(false, false, false, true, address(escrow));
        emit SubOneEscrow.ArbiterUpdated(arbiter, newArb);
        vm.prank(owner);
        escrow.setArbiter(newArb);
        assertEq(escrow.arbiter(), newArb);
    }

    function test_SetArbiter_RevertsZero() public {
        vm.prank(owner);
        vm.expectRevert(SubOneEscrow.ZeroAddress.selector);
        escrow.setArbiter(address(0));
    }

    function test_SetArbiter_OnlyOwner() public {
        vm.prank(arbiter);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, arbiter));
        escrow.setArbiter(stranger);
    }

    function test_SetAutoReleasePeriod_HappyPathAndEvent() public {
        vm.expectEmit(false, false, false, true, address(escrow));
        emit SubOneEscrow.AutoReleasePeriodUpdated(30 days, 5 days);
        vm.prank(owner);
        escrow.setAutoReleasePeriod(5);
        assertEq(escrow.autoReleasePeriod(), 5 days);
    }

    function test_SetAutoReleasePeriod_Bounds() public {
        vm.startPrank(owner);
        vm.expectRevert(SubOneEscrow.InvalidAutoReleaseDays.selector);
        escrow.setAutoReleasePeriod(0);
        vm.expectRevert(SubOneEscrow.InvalidAutoReleaseDays.selector);
        escrow.setAutoReleasePeriod(91);
        escrow.setAutoReleasePeriod(1);
        assertEq(escrow.autoReleasePeriod(), 1 days);
        escrow.setAutoReleasePeriod(90);
        assertEq(escrow.autoReleasePeriod(), 90 days);
        vm.stopPrank();
    }

    function test_SetAutoReleasePeriod_OnlyOwner() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        escrow.setAutoReleasePeriod(5);
    }

    function test_SetAutoReleasePeriod_DoesNotAffectExistingJob() public {
        uint256 id = _create();
        uint256 at = escrow.getJob(id).autoReleaseAt;
        vm.prank(owner);
        escrow.setAutoReleasePeriod(1);
        assertEq(escrow.getJob(id).autoReleaseAt, at);
    }

    // ---------- Ownable2Step ----------
    function test_Ownable2Step_TransferAndAccept() public {
        address newOwner = makeAddr("newOwner");
        vm.prank(owner);
        escrow.transferOwnership(newOwner);
        assertEq(escrow.owner(), owner);
        assertEq(escrow.pendingOwner(), newOwner);

        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        escrow.acceptOwnership();

        vm.prank(newOwner);
        escrow.acceptOwnership();
        assertEq(escrow.owner(), newOwner);
        assertEq(escrow.pendingOwner(), address(0));

        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, owner));
        escrow.setArbiter(stranger);
    }

    function test_TransferOwnership_OnlyOwner() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        escrow.transferOwnership(stranger);
    }

    function test_RenounceOwnership_RevertsForOwner() public {
        vm.prank(owner);
        vm.expectRevert(SubOneEscrow.OwnershipRenunciationDisabled.selector);
        escrow.renounceOwnership();
        assertEq(escrow.owner(), owner);
    }

    function test_RenounceOwnership_NonOwnerGetsUnauthorized() public {
        vm.prank(stranger);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, stranger));
        escrow.renounceOwnership();
    }
}
