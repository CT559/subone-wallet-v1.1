// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @dev Minimal 6-decimal ERC20 for etching at the canonical USDC address.
/// Storage-based config only (vm.etch copies code, not storage), so all knobs default to "off".
/// - blocked[to]: transfer() to `to` reverts (revertMode) or returns false.
/// - hookTo/hookTarget/hookData: when transfer() pays `hookTo`, calls hookTarget with hookData
///   (used to attempt reentrancy); result recorded in lastHookOk/lastHookRet.
contract MockERC20 {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public totalSupply;

    mapping(address => bool) public blocked;
    bool public revertMode; // true = revert, false = return false
    address public hookTo;
    address public hookTarget;
    bytes public hookData;
    bool public hookCalled;
    bool public lastHookOk;
    bytes public lastHookRet;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function decimals() external pure returns (uint8) {
        return 6;
    }

    function name() external pure returns (string memory) {
        return "Mock USDC";
    }

    function symbol() external pure returns (string memory) {
        return "mUSDC";
    }

    function setBlocked(address who, bool isBlocked, bool _revertMode) external {
        blocked[who] = isBlocked;
        revertMode = _revertMode;
    }

    function setHook(address to, address target, bytes calldata data) external {
        hookTo = to;
        hookTarget = target;
        hookData = data;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
        totalSupply += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        if (blocked[to]) {
            if (revertMode) revert("blocked");
            return false;
        }
        _move(msg.sender, to, amount);
        if (hookTo != address(0) && to == hookTo) {
            hookCalled = true;
            (bool ok, bytes memory ret) = hookTarget.call(hookData);
            lastHookOk = ok;
            lastHookRet = ret;
        }
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= amount, "allowance");
            allowance[from][msg.sender] = allowed - amount;
        }
        _move(from, to, amount);
        return true;
    }

    function _move(address from, address to, uint256 amount) internal {
        require(balanceOf[from] >= amount, "balance");
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
    }
}
