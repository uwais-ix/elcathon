import json
from pathlib import Path

MINIMUM_LINE_PERCENT = 90.0
MINIMUM_BRANCH_PERCENT = 80.0
COVERAGE_PATH = Path(__file__).parents[1] / "coverage.json"


def percentage(covered: int, total: int) -> float:
    return 100.0 if total == 0 else covered / total * 100


def main() -> int:
    report = json.loads(COVERAGE_PATH.read_text(encoding="utf-8"))
    totals = report["totals"]
    line_percent = percentage(totals["covered_lines"], totals["num_statements"])
    branch_percent = percentage(totals["covered_branches"], totals["num_branches"])
    print(f"renderer coverage: lines={line_percent:.2f}% branches={branch_percent:.2f}%")

    if line_percent < MINIMUM_LINE_PERCENT or branch_percent < MINIMUM_BRANCH_PERCENT:
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
