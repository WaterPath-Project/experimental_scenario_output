#!/usr/bin/env python3
"""
CSV to JSON converter with unnamed column filtering
This script processes CSV files and converts them to JSON while filtering out unnamed columns
"""

import pandas as pd
import json
import os
from pathlib import Path

def clean_dataframe(df):
    """Remove unnamed columns and clean up the dataframe"""
    # Remove columns that start with 'Unnamed'
    unnamed_cols = [col for col in df.columns if str(col).startswith('Unnamed')]
    if unnamed_cols:
        print(f"Removing unnamed columns: {unnamed_cols}")
        df = df.drop(columns=unnamed_cols)
    
    # Remove any completely empty columns
    df = df.dropna(axis=1, how='all')
    
    # NaN values will be handled during JSON serialization
    
    return df

def process_csv_files():
    """Process all CSV files in the parent directory and subdirectories"""
    # Go up one level to find the CSV files
    parent_dir = Path('..') 
    all_data = []
    
    # Find all CSV files
    csv_files = list(parent_dir.rglob('*.csv'))
    print(f"Found {len(csv_files)} CSV files")
    
    for csv_file in csv_files:
        try:
            print(f"Processing: {csv_file}")
            
            # Read CSV file
            df = pd.read_csv(csv_file)
            print(f"  - Original shape: {df.shape}")
            
            # Clean dataframe
            df = clean_dataframe(df)
            print(f"  - Cleaned shape: {df.shape}")
            
            # Add metadata columns
            df['source_file'] = csv_file.name
            
            # Determine scenario info from filename or folder structure
            file_path_parts = csv_file.parts
            file_path_str = str(csv_file).lower()
            
            if 'baseline' in file_path_str:
                df['source_scenario'] = 'baseline'
                df['source_rcp'] = 'N/A'
                df['source_model'] = 'baseline'
                df['year'] = 2010
            else:
                # Extract scenario info from path (looking for 'ssp1' or 'ssp2' anywhere in path)
                if 'ssp1' in file_path_str:
                    df['source_scenario'] = 'ssp1'
                elif 'ssp2' in file_path_str:
                    df['source_scenario'] = 'ssp2'
                else:
                    df['source_scenario'] = 'unknown'
                
                # Extract RCP info
                rcp_found = False
                for part in file_path_parts:
                    if 'rcp' in part.lower():
                        df['source_rcp'] = part.lower()
                        rcp_found = True
                        break
                if not rcp_found:
                    df['source_rcp'] = 'N/A'
                
                # Extract model info
                model_found = False
                for part in file_path_parts:
                    if any(model in part.lower() for model in ['hadgem', 'miroc']):
                        df['source_model'] = part.lower()
                        model_found = True
                        break
                if not model_found:
                    df['source_model'] = 'unknown'
                
                df['year'] = 2050
            
            # Convert to records and add to all_data
            records = df.to_dict('records')
            all_data.extend(records)
            print(f"  - Added {len(records)} records")
            
        except Exception as e:
            print(f"Error processing {csv_file}: {e}")
            continue
    
    return all_data

def main():
    """Main function"""
    print("Starting CSV to JSON conversion (without unnamed columns)...")
    
    # Process all CSV files
    all_data = process_csv_files()
    
    if not all_data:
        print("No data found!")
        return
    
    print(f"\nTotal records processed: {len(all_data)}")
    
    # Show sample of what columns we have now
    if all_data:
        sample_keys = list(all_data[0].keys())
        print(f"Sample record has {len(sample_keys)} columns")
        print("Sample columns:", sample_keys[:10], "..." if len(sample_keys) > 10 else "")
        
        # Check if there are any unnamed columns left
        unnamed_keys = [k for k in sample_keys if str(k).startswith('Unnamed')]
        if unnamed_keys:
            print(f"WARNING: Still found unnamed columns: {unnamed_keys}")
        else:
            print("✓ No unnamed columns found in cleaned data")
    
    # Save to JSON file in the public directory
    output_path = Path('public/consolidated_data.json')
    output_path.parent.mkdir(parents=True, exist_ok=True)
    
    # Convert to DataFrame and use pandas to_json which handles NaN properly
    df_final = pd.DataFrame(all_data)
    
    with open(output_path, 'w') as f:
        f.write(df_final.to_json(orient='records', indent=2))
    
    print(f"\nData successfully saved to: {output_path}")
    print(f"File size: {output_path.stat().st_size / (1024*1024):.1f} MB")

if __name__ == "__main__":
    main()
