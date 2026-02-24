#!/usr/bin/env python3
"""
CSV to JSON Converter with Structure Standardization
This script analyzes CSV files, ensures consistent column structure, and converts to JSON.
"""

import os
import pandas as pd
import json
from pathlib import Path
from typing import Dict, List, Set, Tuple
import re

def analyze_csv_structures(base_path: str) -> Dict[str, List[str]]:
    """
    Analyze all CSV files and group them by column structure.
    """
    structures = {}
    csv_files = list(Path(base_path).rglob("*.csv"))
    
    print(f"Found {len(csv_files)} CSV files")
    
    for csv_file in csv_files:
        try:
            # Read only the header to determine structure
            df_header = pd.read_csv(csv_file, nrows=0)
            columns = list(df_header.columns)
            
            # Create a structure key based on number of columns and key column names
            structure_key = f"{len(columns)}_cols"
            
            if structure_key not in structures:
                structures[structure_key] = {
                    'columns': columns,
                    'files': []
                }
            
            structures[structure_key]['files'].append(str(csv_file))
            
        except Exception as e:
            print(f"Error reading {csv_file}: {e}")
    
    return structures

def get_master_column_set(structures: Dict) -> List[str]:
    """
    Determine the master set of columns that all files should have.
    Uses the most comprehensive structure as the base.
    """
    max_cols = 0
    master_columns = []
    
    for structure_key, structure_info in structures.items():
        if len(structure_info['columns']) > max_cols:
            max_cols = len(structure_info['columns'])
            master_columns = structure_info['columns']
    
    return master_columns

def standardize_csv_file(csv_file: str, master_columns: List[str]) -> pd.DataFrame:
    """
    Read a CSV file and standardize it to have all master columns.
    Missing columns will be filled with appropriate default values.
    """
    try:
        df = pd.read_csv(csv_file)
        
        # Get the current columns
        current_columns = list(df.columns)
        
        # Add missing columns with default values
        for col in master_columns:
            if col not in current_columns:
                if col.startswith('pathogen_') or col.startswith('diffuse'):
                    df[col] = 0  # Numeric columns default to 0
                else:
                    df[col] = ''  # Text columns default to empty string
        
        # Reorder columns to match master order
        df = df[master_columns]
        
        # Add metadata about file source
        file_path = Path(csv_file)
        df['source_file'] = file_path.name
        
        # Extract metadata from folder structure
        path_parts = file_path.parts
        base_idx = next(i for i, part in enumerate(path_parts) if 'scenarios_out_ug' in part)
        relative_parts = path_parts[base_idx + 1:]
        
        if len(relative_parts) >= 1:
            # Parse primary scenario and year from folder name (e.g., "baseline 2010-15", "ssp1 2050")
            primary_folder = relative_parts[0]
            if 'baseline' in primary_folder.lower():
                source_scenario = 'baseline'
                year = 2010  # Extract from "baseline 2010-15"
            elif 'ssp1' in primary_folder.lower():
                source_scenario = 'ssp1'
                year = 2050  # Extract from "ssp1 2050"
            elif 'ssp2' in primary_folder.lower():
                source_scenario = 'ssp2'
                year = 2050  # Extract from "ssp2 2050"
            else:
                source_scenario = primary_folder
                year = None
        else:
            source_scenario = 'unknown'
            year = None
        
        # Extract RCP scenario from subfolder (e.g., "rcp2.6", "rcp4.5", "rcp6.0")
        if len(relative_parts) >= 2 and 'rcp' in relative_parts[1].lower():
            source_rcp = relative_parts[1]
        else:
            source_rcp = 'N/A'
        
        # Extract model from subfolder (e.g., "hadgem2-es", "miroc5")
        if len(relative_parts) >= 3:
            source_model = relative_parts[2]
        elif len(relative_parts) >= 2 and 'rcp' not in relative_parts[1].lower() and not relative_parts[1].endswith('.csv'):
            source_model = relative_parts[1]
        else:
            source_model = 'baseline' if source_scenario == 'baseline' else 'unknown'
        
        # Assign metadata to all rows
        df['source_scenario'] = source_scenario
        df['year'] = year
        df['source_rcp'] = source_rcp
        df['source_model'] = source_model
        
        return df
        
    except Exception as e:
        print(f"Error processing {csv_file}: {e}")
        return None

def convert_to_json(standardized_data: List[pd.DataFrame], output_file: str) -> None:
    """
    Convert standardized dataframes to JSON format.
    """
    all_data = []
    
    for df in standardized_data:
        if df is not None:
            # Convert DataFrame to dict and add to list
            records = df.to_dict('records')
            all_data.extend(records)
    
    # Save as JSON
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(all_data, f, indent=2, ensure_ascii=False)
    
    print(f"Converted data saved to {output_file}")
    print(f"Total records: {len(all_data)}")

def main():
    """Main function to process CSV files."""
    base_path = r"c:\Users\user\source\scenarios_out_ug"
    output_file = os.path.join(base_path, "consolidated_data.json")
    
    print("Starting CSV analysis and conversion...")
    
    # Step 1: Analyze structures
    print("\n1. Analyzing CSV structures...")
    structures = analyze_csv_structures(base_path)
    
    print("\nFound the following structures:")
    for structure_key, structure_info in structures.items():
        print(f"  {structure_key}: {len(structure_info['files'])} files")
        print(f"    Sample columns: {structure_info['columns'][:5]}..." if len(structure_info['columns']) > 5 else f"    Columns: {structure_info['columns']}")
        print(f"    Sample files: {[Path(f).name for f in structure_info['files'][:3]]}")
        print()
    
    # Step 2: Determine master column set
    print("2. Determining master column structure...")
    master_columns = get_master_column_set(structures)
    print(f"Master structure has {len(master_columns)} columns:")
    for i, col in enumerate(master_columns):
        print(f"  {i+1:2d}. {col}")
    
    # Step 3: Standardize all files
    print("\n3. Standardizing all CSV files...")
    standardized_data = []
    
    all_csv_files = list(Path(base_path).rglob("*.csv"))
    for i, csv_file in enumerate(all_csv_files, 1):
        print(f"Processing {i}/{len(all_csv_files)}: {csv_file.name}")
        standardized_df = standardize_csv_file(str(csv_file), master_columns)
        if standardized_df is not None:
            standardized_data.append(standardized_df)
    
    # Step 4: Convert to JSON
    print(f"\n4. Converting to JSON...")
    convert_to_json(standardized_data, output_file)
    
    # Step 5: Generate summary report
    print("\n5. Generating summary report...")
    
    # Collect metadata statistics
    all_scenarios = set()
    all_rcps = set()
    all_models = set()
    all_years = set()
    
    for df in standardized_data:
        if df is not None:
            all_scenarios.update(df['source_scenario'].unique())
            all_rcps.update(df['source_rcp'].unique())
            all_models.update(df['source_model'].unique())
            all_years.update(df['year'].dropna().unique())
    
    summary = {
        'total_files_processed': len(all_csv_files),
        'total_records': sum(len(df) for df in standardized_data if df is not None),
        'column_structures_found': len(structures),
        'master_columns': len(master_columns),
        'output_file': output_file,
        'metadata_summary': {
            'scenarios': sorted(list(all_scenarios)),
            'rcp_versions': sorted(list(all_rcps)),
            'models': sorted(list(all_models)),
            'years': sorted([int(y) for y in all_years if y is not None])
        }
    }
    
    summary_file = os.path.join(base_path, "conversion_summary.json")
    with open(summary_file, 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2)
    
    print(f"\nConversion completed successfully!")
    print(f"Summary saved to: {summary_file}")
    print(f"Data saved to: {output_file}")
    print(f"Processed {summary['total_files_processed']} files with {summary['total_records']} total records")
    
    # Display metadata summary
    print(f"\n📊 Metadata Summary:")
    print(f"   Scenarios: {', '.join(summary['metadata_summary']['scenarios'])}")
    print(f"   RCP Versions: {', '.join(summary['metadata_summary']['rcp_versions'])}")
    print(f"   Models: {', '.join(summary['metadata_summary']['models'])}")
    print(f"   Years: {', '.join(map(str, summary['metadata_summary']['years']))}")

if __name__ == "__main__":
    main()
