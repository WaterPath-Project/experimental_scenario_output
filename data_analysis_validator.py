#!/usr/bin/env python3
"""
Data Analysis and Validation Report for Consolidated CSV Data
This script analyzes the consolidated JSON data and provides insights.
"""

import json
import pandas as pd
from collections import defaultdict, Counter
from pathlib import Path
import matplotlib.pyplot as plt
import seaborn as sns

def load_and_analyze_data(json_file: str) -> dict:
    """Load JSON data and perform comprehensive analysis."""
    
    with open(json_file, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    df = pd.DataFrame(data)
    
    analysis = {
        'data_summary': {
            'total_records': len(df),
            'total_columns': len(df.columns),
            'unique_countries': df['countryname'].nunique(),
            'unique_scenarios': df['source_scenario'].nunique(),
            'unique_rcps': df['source_rcp'].nunique(),
            'unique_models': df['source_model'].nunique()
        },
        'file_distribution': dict(df['source_file'].value_counts()),
        'scenario_distribution': dict(df['source_scenario'].value_counts()),
        'rcp_distribution': dict(df['source_rcp'].value_counts()),
        'model_distribution': dict(df['source_model'].value_counts()),
        'data_types': dict(df.dtypes.astype(str)),
        'missing_data': dict(df.isnull().sum()),
        'countries': sorted(df['countryname'].unique().tolist())
    }
    
    # Calculate statistics for pathogen columns
    pathogen_cols = [col for col in df.columns if col.startswith('pathogen_')]
    analysis['pathogen_stats'] = {}
    
    for col in pathogen_cols:
        analysis['pathogen_stats'][col] = {
            'mean': float(df[col].mean()),
            'std': float(df[col].std()),
            'min': float(df[col].min()),
            'max': float(df[col].max()),
            'non_zero_count': int((df[col] != 0).sum()),
            'zero_count': int((df[col] == 0).sum())
        }
    
    return analysis, df

def create_data_quality_report(df: pd.DataFrame) -> dict:
    """Create a detailed data quality report."""
    
    quality_report = {
        'completeness': {},
        'consistency': {},
        'validity': {},
        'structure_validation': {}
    }
    
    # Completeness check
    total_rows = len(df)
    for col in df.columns:
        missing_count = df[col].isnull().sum()
        quality_report['completeness'][col] = {
            'missing_count': int(missing_count),
            'missing_percentage': float(missing_count / total_rows * 100),
            'complete': missing_count == 0
        }
    
    # Consistency checks
    # Check if same country appears with same ISO code across files
    iso_consistency = df.groupby('countryname')['iso'].nunique()
    inconsistent_countries = iso_consistency[iso_consistency > 1].to_dict()
    quality_report['consistency']['iso_country_mapping'] = {
        'consistent': len(inconsistent_countries) == 0,
        'inconsistent_countries': inconsistent_countries
    }
    
    # Check data ranges for pathogen columns
    pathogen_cols = [col for col in df.columns if col.startswith('pathogen_')]
    negative_values = {}
    for col in pathogen_cols:
        negative_count = (df[col] < 0).sum()
        if negative_count > 0:
            negative_values[col] = int(negative_count)
    
    quality_report['validity']['negative_pathogen_values'] = {
        'found_negative_values': len(negative_values) > 0,
        'columns_with_negatives': negative_values
    }
    
    # Structure validation
    expected_columns = [
        'countryname', 'iso', 'source_file', 'source_scenario', 
        'source_rcp', 'source_model'
    ]
    
    missing_expected = [col for col in expected_columns if col not in df.columns]
    quality_report['structure_validation'] = {
        'has_all_expected_columns': len(missing_expected) == 0,
        'missing_expected_columns': missing_expected,
        'total_columns': len(df.columns),
        'pathogen_columns_count': len(pathogen_cols)
    }
    
    return quality_report

def generate_summary_report(analysis: dict, quality_report: dict, output_dir: str) -> None:
    """Generate a comprehensive summary report."""
    
    report = {
        'CSV to JSON Conversion Summary': {
            'conversion_date': '2025-09-12',
            'status': 'SUCCESS',
            'data_summary': analysis['data_summary'],
            'data_quality': {
                'overall_completeness': f"{sum(1 for col_info in quality_report['completeness'].values() if col_info['complete'])}/{len(quality_report['completeness'])} columns complete",
                'iso_consistency': 'PASS' if quality_report['consistency']['iso_country_mapping']['consistent'] else 'FAIL',
                'data_validity': 'PASS' if not quality_report['validity']['negative_pathogen_values']['found_negative_values'] else 'WARNING',
                'structure_validation': 'PASS' if quality_report['structure_validation']['has_all_expected_columns'] else 'FAIL'
            }
        },
        'File Distribution': analysis['file_distribution'],
        'Scenario Breakdown': {
            'scenarios': analysis['scenario_distribution'],
            'rcp_scenarios': analysis['rcp_distribution'],
            'models': analysis['model_distribution']
        },
        'Data Structure': {
            'total_columns': analysis['data_summary']['total_columns'],
            'pathogen_columns': quality_report['structure_validation']['pathogen_columns_count'],
            'metadata_columns': 6,  # source_file, source_scenario, etc.
            'identifier_columns': 3   # countryname, iso, Unnamed: 0
        },
        'Countries Included': analysis['countries'],
        'Detailed Quality Report': quality_report
    }
    
    # Save the report
    report_file = Path(output_dir) / 'data_analysis_report.json'
    with open(report_file, 'w', encoding='utf-8') as f:
        json.dump(report, f, indent=2, ensure_ascii=False)
    
    print(f"Detailed analysis report saved to: {report_file}")
    return report

def create_visual_summary(df: pd.DataFrame, output_dir: str) -> None:
    """Create visual summaries of the data (text-based for now)."""
    
    print("\n=== VISUAL DATA SUMMARY ===")
    
    # Scenario distribution
    print(f"\n📊 Data Distribution by Scenario:")
    scenario_counts = df['source_scenario'].value_counts()
    for scenario, count in scenario_counts.items():
        percentage = count / len(df) * 100
        print(f"   {scenario:12}: {count:4} records ({percentage:5.1f}%)")
    
    # RCP distribution
    print(f"\n🌡️  Climate Scenario (RCP) Distribution:")
    rcp_counts = df['source_rcp'].value_counts()
    for rcp, count in rcp_counts.items():
        percentage = count / len(df) * 100
        print(f"   {rcp:8}: {count:4} records ({percentage:5.1f}%)")
    
    # Model distribution
    print(f"\n🔬 Model Distribution:")
    model_counts = df['source_model'].value_counts()
    for model, count in model_counts.items():
        percentage = count / len(df) * 100
        print(f"   {model:15}: {count:4} records ({percentage:5.1f}%)")
    
    # Top pathogen emission sources
    print(f"\n🦠 Top Pathogen Emission Categories (by mean value):")
    pathogen_cols = [col for col in df.columns if col.startswith('pathogen_')]
    pathogen_means = df[pathogen_cols].mean().sort_values(ascending=False)
    
    for i, (col, mean_val) in enumerate(pathogen_means.head(10).items(), 1):
        if mean_val > 0:
            print(f"   {i:2d}. {col:35}: {mean_val:15.2e}")

def main():
    """Main function for data analysis."""
    
    base_path = r"c:\Users\user\source\scenarios_out_ug"
    json_file = Path(base_path) / "consolidated_data.json"
    
    print("🔍 Starting Data Analysis and Validation...")
    
    # Load and analyze data
    print("\n1️⃣  Loading and analyzing consolidated data...")
    analysis, df = load_and_analyze_data(str(json_file))
    
    # Create quality report
    print("2️⃣  Performing data quality assessment...")
    quality_report = create_data_quality_report(df)
    
    # Generate comprehensive report
    print("3️⃣  Generating comprehensive analysis report...")
    full_report = generate_summary_report(analysis, quality_report, base_path)
    
    # Create visual summary
    print("4️⃣  Creating visual summary...")
    create_visual_summary(df, base_path)
    
    # Print key findings
    print(f"\n✅ ANALYSIS COMPLETE!")
    print(f"   📁 Processed {analysis['data_summary']['total_records']} records from {len(analysis['file_distribution'])} files")
    print(f"   🌍 Covering {analysis['data_summary']['unique_countries']} countries")
    print(f"   📊 Across {analysis['data_summary']['unique_scenarios']} scenarios")
    print(f"   🔢 With {analysis['data_summary']['total_columns']} standardized columns")
    
    # Data quality summary
    complete_cols = sum(1 for col_info in quality_report['completeness'].values() if col_info['complete'])
    total_cols = len(quality_report['completeness'])
    print(f"   ✨ Data Quality: {complete_cols}/{total_cols} columns complete")
    
    if quality_report['consistency']['iso_country_mapping']['consistent']:
        print(f"   ✅ ISO-Country mapping is consistent")
    else:
        print(f"   ⚠️  ISO-Country mapping has inconsistencies")
    
    if not quality_report['validity']['negative_pathogen_values']['found_negative_values']:
        print(f"   ✅ No negative pathogen values found")
    else:
        print(f"   ⚠️  Found negative pathogen values in some columns")

if __name__ == "__main__":
    main()
