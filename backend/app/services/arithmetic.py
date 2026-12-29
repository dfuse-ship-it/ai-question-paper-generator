"""Check arithmetic expressions supplied with numerical question drafts."""
import ast
import math
import operator

OPERATIONS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
              ast.Div: operator.truediv, ast.Pow: operator.pow}


def calculate(expression):
    if len(expression) > 120:
        raise ValueError("Expression too long")
    tree = ast.parse(expression, mode="eval")

    def visit(node, depth=0):
        if depth > 12:
            raise ValueError("Expression too deep")
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            value = node.value
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            value = visit(node.operand, depth + 1) * (-1 if isinstance(node.op, ast.USub) else 1)
        elif isinstance(node, ast.BinOp) and type(node.op) in OPERATIONS:
            left, right = visit(node.left, depth + 1), visit(node.right, depth + 1)
            if isinstance(node.op, ast.Pow) and abs(right) > 6:
                raise ValueError("Exponent too large")
            value = OPERATIONS[type(node.op)](left, right)
        else:
            raise ValueError("Unsupported expression")
        if isinstance(value, complex) or not math.isfinite(value) or abs(value) > 1e12:
            raise ValueError("Invalid result")
        return value
    return visit(tree.body)


def matches(expression, expected):
    try:
        return math.isclose(calculate(expression), expected, rel_tol=1e-6, abs_tol=1e-8)
    except (ValueError, SyntaxError, TypeError, ArithmeticError, OverflowError):
        return False
