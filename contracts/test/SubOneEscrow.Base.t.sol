// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SubOneEscrow} from "../SubOneEscrow.sol";
import {MockERC20} from "../test-helpers/MockERC20.sol";

abstract contract SubOneEscrowTestBase is Test {
    address internal constant USDC = 0x3600000000000000000000000000000000000000;

    SubOneEscrow internal escrow;
    MockERC20 internal usdc;

    address internal owner = makeAddr("owner");
    address internal arbiter = makeAddr("arbiter");
    address internal feeRecipient = makeAddr("feeRecipient");
    address internal client = makeAddr("client");
    address internal freelancer = makeAddr("freelancer");
    address internal stranger = makeAddr("stranger");

    uint256 internal constant AMOUNT = 1_000e6;
    bytes32 internal constant REF = keccak256("ref");

    function setUp() public virtual {
        MockERC20 mock = new MockERC20();
        vm.etch(USDC, address(mock).code);
        usdc = MockERC20(USDC);

        escrow = new SubOneEscrow(owner, arbiter, feeRecipient);

        usdc.mint(client, 1_000_000_000e6);
        vm.prank(client);
        usdc.approve(address(escrow), type(uint256).max);
    }

    function _create() internal returns (uint256) {
        return _createFor(client, freelancer, AMOUNT, 0);
    }

    function _createFor(address _client, address _freelancer, uint256 amount, uint256 customDays)
        internal
        returns (uint256 id)
    {
        if (usdc.balanceOf(_client) < amount) usdc.mint(_client, amount);
        vm.startPrank(_client);
        usdc.approve(address(escrow), type(uint256).max);
        id = escrow.createJob(_freelancer, amount, "desc", REF, customDays);
        vm.stopPrank();
    }

    function _dispute(uint256 id) internal {
        vm.prank(client);
        escrow.openDispute(id);
    }

    function _status(uint256 id) internal view returns (SubOneEscrow.JobStatus) {
        return escrow.getJob(id).status;
    }

    function _fee(uint256 amount, uint256 bps) internal pure returns (uint256) {
        return (amount * bps) / 10_000;
    }
}
