// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SubOneEscrowTestBase} from "./SubOneEscrow.Base.t.sol";
import {SubOneEscrow} from "../SubOneEscrow.sol";

contract SubOneEscrowDisputeTest is SubOneEscrowTestBase {
    // ---------- openDispute ----------
    function test_OpenDispute_ByClientAndEvent() public {
        uint256 id = _create();
        skip(1 days);
        vm.expectEmit(true, true, false, false, address(escrow));
        emit SubOneEscrow.DisputeOpened(id, client);
        vm.prank(client);
        escrow.openDispute(id);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Disputed));
        assertEq(escrow.disputedAt(id), block.timestamp);
    }

    function test_OpenDispute_ByFreelancerOnCompletedJob() public {
        uint256 id = _create();
        vm.startPrank(freelancer);
        escrow.markComplete(id);
        vm.expectEmit(true, true, false, false, address(escrow));
        emit SubOneEscrow.DisputeOpened(id, freelancer);
        escrow.openDispute(id);
        vm.stopPrank();
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Disputed));
    }

    function test_OpenDispute_RevertsForThirdParty() public {
        uint256 id = _create();
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.openDispute(id);
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.openDispute(id);
    }

    function test_OpenDispute_WindowBoundary() public {
        uint256 id = _create();
        uint256 at = escrow.getJob(id).autoReleaseAt;
        vm.warp(at - 1);
        uint256 id2 = id; // still open one second before
        vm.prank(client);
        escrow.openDispute(id2);

        uint256 idB = _create(); // created at (at - 1)
        uint256 atB = escrow.getJob(idB).autoReleaseAt;
        vm.warp(atB);
        vm.prank(client);
        vm.expectRevert(SubOneEscrow.DisputeWindowClosed.selector);
        escrow.openDispute(idB);
    }

    function test_OpenDispute_RevertsIfAlreadyDisputedOrReleased() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(freelancer);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.openDispute(id);

        uint256 id2 = _create();
        vm.startPrank(client);
        escrow.release(id2);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.openDispute(id2);
        vm.stopPrank();
    }

    // ---------- resolveDispute ----------
    function test_ResolveDispute_SplitMathAndEvent() public {
        uint256 id = _create();
        _dispute(id);
        uint256 clientBefore = usdc.balanceOf(client);
        // fee 5e6, net 995e6, 70% => 696.5e6 / 298.5e6
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.DisputeResolved(id, 7000, 696_500_000, 298_500_000, 5e6);
        vm.prank(arbiter);
        escrow.resolveDispute(id, 7000);
        assertEq(usdc.balanceOf(freelancer), 696_500_000);
        assertEq(usdc.balanceOf(client) - clientBefore, 298_500_000);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(usdc.balanceOf(address(escrow)), 0);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_ResolveDispute_ExtremesZeroAndFull() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(arbiter);
        escrow.resolveDispute(id, 10_000);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);

        uint256 id2 = _create();
        _dispute(id2);
        uint256 clientBefore = usdc.balanceOf(client);
        vm.prank(arbiter);
        escrow.resolveDispute(id2, 0);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6); // unchanged
        assertEq(usdc.balanceOf(client) - clientBefore, AMOUNT - 5e6);
    }

    function test_ResolveDispute_UsesSnapshottedFee() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(owner);
        escrow.setFee(200, feeRecipient);
        vm.prank(arbiter);
        escrow.resolveDispute(id, 10_000);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
    }

    function test_ResolveDispute_RevertsInvalidBps() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.InvalidFreelancerBps.selector);
        escrow.resolveDispute(id, 10_001);
    }

    function test_ResolveDispute_RevertsNonArbiter() public {
        uint256 id = _create();
        _dispute(id);
        address[4] memory callers = [owner, client, freelancer, stranger];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(SubOneEscrow.NotArbiter.selector);
            escrow.resolveDispute(id, 5000);
        }
    }

    function test_ResolveDispute_RevertsIfNotDisputedOrTwice() public {
        uint256 id = _create();
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.resolveDispute(id, 5000);

        _dispute(id);
        vm.startPrank(arbiter);
        escrow.resolveDispute(id, 5000);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.resolveDispute(id, 5000);
        vm.stopPrank();
    }

    function testFuzz_ResolveDispute_PayoutsSumToAmount(uint256 amount, uint256 bps, uint256 feeBps_) public {
        amount = bound(amount, 1, 1e15);
        bps = bound(bps, 0, 10_000);
        feeBps_ = bound(feeBps_, 0, 200);
        vm.prank(owner);
        escrow.setFee(feeBps_, feeRecipient);

        uint256 id = _createFor(client, freelancer, amount, 0);
        _dispute(id);

        uint256 clientBefore = usdc.balanceOf(client);
        uint256 fee = _fee(amount, feeBps_);
        uint256 net = amount - fee;
        uint256 expFl = (net * bps) / 10_000;

        vm.prank(arbiter);
        escrow.resolveDispute(id, bps);

        uint256 flGot = usdc.balanceOf(freelancer);
        uint256 clGot = usdc.balanceOf(client) - clientBefore;
        uint256 feeGot = usdc.balanceOf(feeRecipient);
        assertEq(flGot, expFl);
        assertEq(feeGot, fee);
        assertEq(flGot + clGot + feeGot, amount, "payouts != amount");
        assertEq(usdc.balanceOf(address(escrow)), 0);
    }

    // ---------- refund ----------
    function test_Refund_ByArbiterFullAmountNoFee() public {
        uint256 id = _create();
        _dispute(id);
        uint256 before_ = usdc.balanceOf(client);
        vm.expectEmit(true, true, false, true, address(escrow));
        emit SubOneEscrow.JobRefunded(id, client, AMOUNT);
        vm.prank(arbiter);
        escrow.refund(id);
        assertEq(usdc.balanceOf(client) - before_, AMOUNT);
        assertEq(usdc.balanceOf(feeRecipient), 0);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Refunded));
    }

    function test_Refund_ByOwner() public {
        uint256 id = _create();
        _dispute(id);
        vm.prank(owner);
        escrow.refund(id);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Refunded));
    }

    function test_Refund_RevertsUnauthorized() public {
        uint256 id = _create();
        _dispute(id);
        address[3] memory callers = [client, freelancer, stranger];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(SubOneEscrow.NotArbiter.selector);
            escrow.refund(id);
        }
    }

    function test_Refund_RevertsIfNotDisputedOrTwice() public {
        uint256 id = _create();
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.refund(id);
        _dispute(id);
        vm.startPrank(arbiter);
        escrow.refund(id);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.refund(id);
        vm.stopPrank();
    }

    // ---------- emergencyResolve ----------
    function test_Emergency_FreelancerPathDeductsSnapshotFee() public {
        uint256 id = _create();
        vm.prank(owner);
        escrow.setFee(200, feeRecipient); // must not apply
        skip(30 days);
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.EmergencyResolved(id, freelancer, false);
        vm.prank(arbiter);
        escrow.emergencyResolve(id, false);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_Emergency_FreelancerPathEmitsJobReleased() public {
        uint256 id = _create();
        skip(30 days);
        vm.expectEmit(true, true, false, true, address(escrow));
        emit SubOneEscrow.JobReleased(id, freelancer, AMOUNT - 5e6, 5e6);
        vm.prank(owner);
        escrow.emergencyResolve(id, false);
    }

    function test_Emergency_ClientPathIsFeeFree() public {
        uint256 id = _create();
        skip(30 days);
        uint256 before_ = usdc.balanceOf(client);
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.EmergencyResolved(id, client, true);
        vm.prank(owner);
        escrow.emergencyResolve(id, true);
        assertEq(usdc.balanceOf(client) - before_, AMOUNT);
        assertEq(usdc.balanceOf(feeRecipient), 0);
        assertEq(usdc.balanceOf(freelancer), 0);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_Emergency_WorksOnCompletedJob() public {
        uint256 id = _create();
        vm.prank(freelancer);
        escrow.markComplete(id);
        skip(30 days);
        vm.prank(arbiter);
        escrow.emergencyResolve(id, true);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_Emergency_RevertsBeforeAutoReleaseAt() public {
        uint256 id = _create();
        skip(30 days - 1);
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.EmergencyNotAvailable.selector);
        escrow.emergencyResolve(id, true);
        vm.prank(owner);
        vm.expectRevert(SubOneEscrow.EmergencyNotAvailable.selector);
        escrow.emergencyResolve(id, false);
    }

    function test_Emergency_RevertsUnauthorized() public {
        uint256 id = _create();
        skip(30 days);
        address[3] memory callers = [client, freelancer, stranger];
        for (uint256 i; i < callers.length; i++) {
            vm.prank(callers[i]);
            vm.expectRevert(SubOneEscrow.NotArbiterOrOwner.selector);
            escrow.emergencyResolve(id, true);
        }
    }

    function test_Emergency_RevertsOnDisputedAndReleased() public {
        uint256 id = _create();
        _dispute(id);
        skip(31 days);
        vm.prank(arbiter);
        vm.expectRevert(SubOneEscrow.EmergencyNotAvailable.selector);
        escrow.emergencyResolve(id, true);

        uint256 id2 = _create();
        skip(30 days);
        vm.startPrank(arbiter);
        escrow.emergencyResolve(id2, true);
        vm.expectRevert(SubOneEscrow.EmergencyNotAvailable.selector);
        escrow.emergencyResolve(id2, true);
        vm.stopPrank();
    }

    // ---------- resolveStaleDispute ----------
    function test_StaleDispute_RevertsAtOrBefore60Days() public {
        uint256 id = _create();
        _dispute(id);
        uint256 t = escrow.disputedAt(id);
        vm.warp(t + 60 days);
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.DisputeTimeoutNotReached.selector);
        escrow.resolveStaleDispute(id);
    }

    function test_StaleDispute_AnyoneCanCallAfter60Days_FiftyFifty() public {
        uint256 id = _create();
        _dispute(id);
        uint256 t = escrow.disputedAt(id);
        vm.warp(t + 60 days + 1);
        uint256 clientBefore = usdc.balanceOf(client);
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.StaleDisputeResolved(id, 497_500_000, 497_500_000, 5e6);
        vm.prank(stranger);
        escrow.resolveStaleDispute(id);
        assertEq(usdc.balanceOf(freelancer), 497_500_000);
        assertEq(usdc.balanceOf(client) - clientBefore, 497_500_000);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(usdc.balanceOf(address(escrow)), 0);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
    }

    function test_StaleDispute_OddNetRemainderGoesToClient() public {
        uint256 id = _createFor(client, freelancer, 1_002, 0); // fee 5, net 997
        _dispute(id);
        skip(61 days);
        uint256 clientBefore = usdc.balanceOf(client);
        escrow.resolveStaleDispute(id);
        assertEq(usdc.balanceOf(freelancer), 498);
        assertEq(usdc.balanceOf(client) - clientBefore, 499);
        assertEq(usdc.balanceOf(feeRecipient), 5);
    }

    function test_StaleDispute_RevertsIfNotDisputed() public {
        uint256 id = _create();
        skip(100 days);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.resolveStaleDispute(id);
    }

    function test_StaleDispute_RevertsTwice() public {
        uint256 id = _create();
        _dispute(id);
        skip(61 days);
        escrow.resolveStaleDispute(id);
        vm.expectRevert(SubOneEscrow.InvalidStatus.selector);
        escrow.resolveStaleDispute(id);
    }

    function testFuzz_StaleDispute_PayoutsSumToAmount(uint256 amount) public {
        amount = bound(amount, 1, 1e15);
        uint256 id = _createFor(client, freelancer, amount, 0);
        _dispute(id);
        skip(61 days);
        uint256 clientBefore = usdc.balanceOf(client);
        escrow.resolveStaleDispute(id);
        uint256 total = usdc.balanceOf(freelancer) + (usdc.balanceOf(client) - clientBefore)
            + usdc.balanceOf(feeRecipient);
        assertEq(total, amount);
        assertEq(usdc.balanceOf(address(escrow)), 0);
    }
}
