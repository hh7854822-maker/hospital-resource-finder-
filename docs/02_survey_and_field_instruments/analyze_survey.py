"""Analyze real team-collected survey responses from survey_responses_template.csv.

Usage:
    python analyze_survey.py survey_responses_template.csv

Note: Rows containing '[FILL' placeholder markers are automatically skipped so
template rows never pollute real field statistics.
"""

import sys
from pathlib import Path
import pandas as pd
import matplotlib.pyplot as plt


def main():
    csv_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "survey_responses_template.csv"
    if not csv_path.exists():
        print(f"Error: CSV file not found at {csv_path}")
        sys.exit(1)

    df = pd.read_csv(csv_path, dtype=str).fillna("")
    # Exclude unedited template placeholder rows
    mask_real = ~df.apply(lambda row: any("[FILL" in str(v) for v in row), axis=1)
    real_df = df[mask_real].copy()

    out_dir = csv_path.parent / "analysis_output"
    out_dir.mkdir(exist_ok=True)

    if real_df.empty:
        print("No real survey responses found yet (only [FILL] template rows present).")
        print("Replace the template rows with real responses collected by the team and re-run.")
        summary = pd.DataFrame([{"metric": "Total Real Responses", "value": 0}])
        summary.to_csv(out_dir / "summary_table.csv", index=False)
        return

    real_df["difficulty_finding_resource_1to5"] = pd.to_numeric(
        real_df["difficulty_finding_resource_1to5"], errors="coerce"
    )
    real_df["willing_to_use_web_portal_1to5"] = pd.to_numeric(
        real_df["willing_to_use_web_portal_1to5"], errors="coerce"
    )

    summary_rows = [
        {"metric": "Total Real Responses", "value": len(real_df)},
        {
            "metric": "Mean Difficulty Finding Resource (1-5)",
            "value": round(real_df["difficulty_finding_resource_1to5"].mean(), 2),
        },
        {
            "metric": "Mean Willingness to Use Web Portal (1-5)",
            "value": round(real_df["willing_to_use_web_portal_1to5"].mean(), 2),
        },
        {
            "metric": "Experienced Emergency Delay (%)",
            "value": round(
                (real_df["emergency_delay_experienced"].str.lower() == "yes").mean() * 100, 1
            ),
        },
        {
            "metric": "Need Accessibility Information (%)",
            "value": round(
                (real_df["needs_accessibility_info"].str.lower() == "yes").mean() * 100, 1
            ),
        },
    ]

    summary_df = pd.DataFrame(summary_rows)
    summary_df.to_csv(out_dir / "summary_table.csv", index=False)
    print(summary_df.to_string(index=False))

    # Chart 1: Most Needed Resource
    fig, ax = plt.subplots(figsize=(7, 4), dpi=180)
    real_df["most_needed_resource"].value_counts().plot(kind="bar", ax=ax, color="#0F5EA8")
    ax.set_title("Most Needed Hospital Resource (Real Field Survey)")
    ax.set_ylabel("Responses")
    plt.xticks(rotation=25, ha="right")
    plt.tight_layout()
    fig.savefig(out_dir / "most_needed_resource.png")
    plt.close(fig)

    # Chart 2: Preferred Language
    fig, ax = plt.subplots(figsize=(6, 4), dpi=180)
    real_df["preferred_language"].value_counts().plot(kind="bar", ax=ax, color="#166534")
    ax.set_title("Preferred Interface Language")
    ax.set_ylabel("Responses")
    plt.xticks(rotation=0)
    plt.tight_layout()
    fig.savefig(out_dir / "preferred_language.png")
    plt.close(fig)

    print(f"Saved summary table and charts to {out_dir}")


if __name__ == "__main__":
    main()
