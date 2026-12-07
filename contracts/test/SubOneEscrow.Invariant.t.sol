// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SubOneEscrowTestBase} from "./SubOneEscrow.Base.t.sol";
import {SubOneEscrow} from "../SubOneEscrow.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";

contract EscrowHandler is Test {
    SubOneEscrow public escrow;
    MockERC20 public usdc;
    address public arbiter;
    address public owner;

    address[] public actors;
    uint256 public created;
    uint256 public settled;

    constructor(SubOneEscrow _escrow, MockERC20 _usdc, address _arbiter, address _owner, address[] memory _actors) {
        escrow = _escrow;
        usdc = _usdc;
        arbiter = _arbiter;
        owner = _owner;
        actors = _actors;
        for (uint256 i; i < _actors.length; i++) {
            usdc.mint(_actors[i], 1e15);
            vm.prank(_actors[i]);
            usdc.approve(address(_escrow), type(uint256).max);
        }
    }

    function actorsLength() external view returns (uint256) {
        return actors.length;
    }

    function _actor(uint256 s) internal view returns (address) {
        return actors[s % actors.length];
    }

    function _job(uint256 s) internal view returns (uint256) {
        uint256 n = escrow.jobCounter() - 1;
        if (n == 0) return 0;
        return bound(s, 1, n);
    }

    function create(uint256 c, uint256 f, uint256 amount, uint256 daysSeed) external {
        address cl = _actor(c);
        address fr = _actor(f);
        if (cl == fr) return;
        amount = bound(amount, 1, 1e10);
        daysSeed = bound(daysSeed, 0, 90);
        vm.prank(cl);
        escrow.createJob(fr, amount, "x", bytes32(0), daysSeed);
        created++;
    }

    function markComplete(uint256 s) external {
        uint256 id = _job(s);
        if (id == 0) return;
        vm.prank(escrow.getJob(id).freelancer);
        try escrow.markComplete(id) {} catch {}
    }

    function release(uint256 s) external {
        uint256 id = _job(s);
        if (id == 0) return;
        vm.prank(escrow.getJob(id).client);
        try escrow.release(id) {} catch {}
    }

    function autoRelease(uint256 s) external {
        uint256 id = _job(s);
        if (id == 0) return;
        try escrow.autoRelease(id) {} catch {}
    }

    function openDispute(uint256 s, bool byClient) external {
        uint256 id = _job(s);
        if (id == 0) return;
        SubOneEscrow.Job memory j = escrow.getJob(id);
        vm.prank(byClient ? j.client : j.freelancer);
        try escrow.openDispute(id) {} catch {}
    }

    function resolveDispute(uint256 s, uint256 bps) external {
        uint256 id = _job(s);
        if (id == 0) return;
        vm.prank(arbiter);
        try escrow.resolveDispute(id, bound(bps, 0, 10_000)) {} catch {}
    }

    function resolveStale(uint256 s) external {
        uint256 id = _job(s);
        if (id == 0) return;
        try escrow.resolveStaleDispute(id) {} catch {}
    }

    function refund(uint256 s) external {
        uint256 id = _job(s);
        if (id == 0) return;
        vm.prank(arbiter);
        try escrow.refund(id) {} catch {}
    }

    function emergency(uint256 s, bool toClient) external {
        uint256 id = _job(s);
        if (id == 0) return;
        vm.prank(owner);
        try escrow.emergencyResolve(id, toClient) {} catch {}
    }

    function claim(uint256 a) external {
        vm.prank(_actor(a));
        try escrow.claim() {} catch {}
    }

    function setBlocked(uint256 a, bool on, bool revertMode) external {
        usdc.setBlocked(_actor(a), on, revertMode);
    }

    function setFee(uint256 bps, uint256 recipient) external {
        vm.prank(owner);
        escrow.setFee(bound(bps, 0, 200), _actor(recipient));
    }

    function warp(uint256 secs) external {
        vm.warp(block.timestamp + bound(secs, 1 hours, 45 days));
    }

    /// Sum of USDC the escrow still owes: live job principals + deferred claimables.
    function liabilities() external view returns (uint256 total) {
        uint256 n = escrow.jobCounter();
        for (uint256 id = 1; id < n; id++) {
            SubOneEscrow.JobStatus st = escrow.getJob(id).status;
            if (
                st == SubOneEscrow.JobStatus.Active || st == SubOneEscrow.JobStatus.Completed
                    || st == SubOneEscrow.JobStatus.Disputed
            ) total += escrow.getJob(id).amount;
        }
        for (uint256 i; i < actors.length; i++) {
            total += escrow.claimable(actors[i]);
        }
    }
}

contract SubOneEscrowInvariantTest is SubOneEscrowTestBase {
    EscrowHandler internal handler;

    function setUp() public override {
        super.setUp();
        address[] memory actors = new address[](5);
        actors[0] = client;
        actors[1] = freelancer;
        actors[2] = feeRecipient;
        actors[3] = makeAddr("a3");
        actors[4] = makeAddr("a4");
        handler = new EscrowHandler(escrow, usdc, arbiter, owner, actors);
        targetContract(address(handler));
    }

    // PROPERTY: contract USDC always covers live job principals + deferred claimables.
    function invariant_BalanceCoversLiabilities() public view {
        assertGe(usdc.balanceOf(address(escrow)), handler.liabilities());
    }

    // PROPERTY: with only the escrow holding funds, balance == liabilities exactly (no stranded funds).
    function invariant_BalanceEqualsLiabilities() public view {
        assertEq(usdc.balanceOf(address(escrow)), handler.liabilities());
    }
}
