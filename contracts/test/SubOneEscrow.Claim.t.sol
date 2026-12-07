// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {SubOneEscrowTestBase} from "./SubOneEscrow.Base.t.sol";
import {SubOneEscrow} from "../SubOneEscrow.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract SubOneEscrowClaimTest is SubOneEscrowTestBase {
    // ---- release with blocked freelancer (both emulation modes) ----
    function _releaseWithBlockedFreelancer(bool revertMode) internal {
        uint256 id = _create();
        usdc.setBlocked(freelancer, true, revertMode);

        uint256 net = AMOUNT - 5e6;
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.PayoutDeferred(freelancer, net);
        vm.prank(client);
        escrow.release(id);

        // job still settles, fee recipient still paid, funds retained for freelancer
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Released));
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(usdc.balanceOf(freelancer), 0);
        assertEq(escrow.claimable(freelancer), net);
        assertEq(usdc.balanceOf(address(escrow)), net);

        // claim fails while still blocked, and claimable is preserved
        vm.prank(freelancer);
        vm.expectRevert();
        escrow.claim();
        assertEq(escrow.claimable(freelancer), net);

        // unblock → claim works
        usdc.setBlocked(freelancer, false, revertMode);
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.Claimed(freelancer, net);
        vm.prank(freelancer);
        escrow.claim();
        assertEq(usdc.balanceOf(freelancer), net);
        assertEq(escrow.claimable(freelancer), 0);
        assertEq(usdc.balanceOf(address(escrow)), 0);

        // second claim has nothing
        vm.prank(freelancer);
        vm.expectRevert(SubOneEscrow.ZeroAmount.selector);
        escrow.claim();
    }

    function test_Claim_BlockedFreelancer_RevertingTransfer() public {
        _releaseWithBlockedFreelancer(true);
    }

    function test_Claim_BlockedFreelancer_FalseReturningTransfer() public {
        _releaseWithBlockedFreelancer(false);
    }

    function test_Claim_ZeroClaimableReverts() public {
        vm.prank(stranger);
        vm.expectRevert(SubOneEscrow.ZeroAmount.selector);
        escrow.claim();
    }

    // ---- resolveDispute: blocked client, other parties still paid ----
    function test_ResolveDispute_BlockedClient_OthersStillPaid() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setBlocked(client, true, false);
        uint256 clientBefore = usdc.balanceOf(client);

        vm.prank(arbiter);
        escrow.resolveDispute(id, 6000); // net 995e6 → fl 597e6, client 398e6
        assertEq(usdc.balanceOf(freelancer), 597_000_000);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
        assertEq(usdc.balanceOf(client), clientBefore);
        assertEq(escrow.claimable(client), 398_000_000);

        usdc.setBlocked(client, false, false);
        vm.prank(client);
        escrow.claim();
        assertEq(usdc.balanceOf(client) - clientBefore, 398_000_000);
    }

    function test_ResolveDispute_BlockedFreelancer_ClientAndFeeStillPaid() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setBlocked(freelancer, true, true);
        uint256 clientBefore = usdc.balanceOf(client);
        vm.prank(arbiter);
        escrow.resolveDispute(id, 6000);
        assertEq(escrow.claimable(freelancer), 597_000_000);
        assertEq(usdc.balanceOf(client) - clientBefore, 398_000_000);
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
    }

    function test_ResolveDispute_BlockedFeeRecipient_ParticipantsStillPaid() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setBlocked(feeRecipient, true, true);
        vm.prank(arbiter);
        escrow.resolveDispute(id, 10_000);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
        assertEq(escrow.claimable(feeRecipient), 5e6);
        usdc.setBlocked(feeRecipient, false, true);
        vm.prank(feeRecipient);
        escrow.claim();
        assertEq(usdc.balanceOf(feeRecipient), 5e6);
    }

    function test_Release_BlockedFeeRecipient_FreelancerStillPaid() public {
        uint256 id = _create();
        usdc.setBlocked(feeRecipient, true, false);
        vm.prank(client);
        escrow.release(id);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6);
        assertEq(escrow.claimable(feeRecipient), 5e6);
    }

    function test_StaleDispute_BlockedClient_FreelancerStillPaid() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setBlocked(client, true, true);
        skip(61 days);
        escrow.resolveStaleDispute(id);
        assertEq(usdc.balanceOf(freelancer), 497_500_000);
        assertEq(escrow.claimable(client), 497_500_000);
    }

    function test_Refund_BlockedClient_Deferred() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setBlocked(client, true, false);
        vm.expectEmit(true, false, false, true, address(escrow));
        emit SubOneEscrow.PayoutDeferred(client, AMOUNT);
        vm.prank(arbiter);
        escrow.refund(id);
        assertEq(escrow.claimable(client), AMOUNT);
        assertEq(uint8(_status(id)), uint8(SubOneEscrow.JobStatus.Refunded));
    }

    function test_Emergency_ClientPath_BlockedClient_Deferred() public {
        uint256 id = _create();
        usdc.setBlocked(client, true, true);
        skip(30 days);
        vm.prank(owner);
        escrow.emergencyResolve(id, true);
        assertEq(escrow.claimable(client), AMOUNT);
    }

    function test_AutoRelease_BlockedFreelancer_Deferred() public {
        uint256 id = _create();
        usdc.setBlocked(freelancer, true, true);
        skip(30 days);
        escrow.autoRelease(id);
        assertEq(escrow.claimable(freelancer), AMOUNT - 5e6);
    }

    function test_Claimable_AccumulatesAcrossJobs() public {
        usdc.setBlocked(freelancer, true, true);
        uint256 a = _create();
        uint256 b = _create();
        vm.startPrank(client);
        escrow.release(a);
        escrow.release(b);
        vm.stopPrank();
        assertEq(escrow.claimable(freelancer), 2 * (AMOUNT - 5e6));
    }

    // ---- reentrancy ----
    function test_Claim_IsNonReentrant() public {
        usdc.setBlocked(freelancer, true, true);
        uint256 id = _create();
        vm.prank(client);
        escrow.release(id);
        usdc.setBlocked(freelancer, false, true);

        // when freelancer is paid by claim(), token calls back into claim()
        usdc.setHook(freelancer, address(escrow), abi.encodeCall(escrow.claim, ()));
        vm.prank(freelancer);
        escrow.claim();

        assertTrue(usdc.hookCalled());
        assertFalse(usdc.lastHookOk());
        assertEq(bytes4(usdc.lastHookRet()), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(usdc.balanceOf(freelancer), AMOUNT - 5e6); // paid exactly once
        assertEq(escrow.claimable(freelancer), 0);
    }

    function test_Release_PayoutCannotReenter() public {
        uint256 id = _create();
        uint256 id2 = _create();
        usdc.setHook(freelancer, address(escrow), abi.encodeCall(escrow.autoRelease, (id2)));
        skip(30 days);
        vm.prank(client);
        escrow.release(id);
        assertTrue(usdc.hookCalled());
        assertFalse(usdc.lastHookOk());
        assertEq(bytes4(usdc.lastHookRet()), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        assertEq(uint8(_status(id2)), uint8(SubOneEscrow.JobStatus.Active));
    }

    function test_ResolveDispute_PayoutCannotReenter() public {
        uint256 id = _create();
        _dispute(id);
        usdc.setHook(client, address(escrow), abi.encodeCall(escrow.refund, (id)));
        vm.prank(arbiter);
        escrow.resolveDispute(id, 5000);
        assertTrue(usdc.hookCalled());
        assertFalse(usdc.lastHookOk());
        assertEq(bytes4(usdc.lastHookRet()), ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
    }
}
