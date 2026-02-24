#!/usr/bin/env python3
"""
Batch ASC to TIFF Converter
Process all ASC files in the scenarios directory structure.
"""

import os
import sys
from pathlib import Path

# Add the current directory to Python path so we can import our converter
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from asc_to_tiff_converter import process_multiple_asc_files, create_colored_tiff, average_asc_files_in_folder, process_all_subfolders_with_averaging, consolidate_existing_csv_files

def process_all_scenarios():
    """Process all ASC files in the entire scenarios directory structure."""
    
    base_path = Path(r"c:\Users\user\source\scenarios_out_ug")
    output_base = base_path / "output" / "tiff_maps"
    
    print("🗺️  Batch ASC to TIFF Converter for All Scenarios")
    print("=" * 60)
    
    # Find all ASC files recursively
    asc_files = list(base_path.rglob("*.asc"))
    print(f"Found {len(asc_files)} ASC files to process")
    
    if len(asc_files) == 0:
        print("No ASC files found!")
        return
    
    # Group files by scenario for organized output
    processed_count = 0
    
    for i, asc_file in enumerate(asc_files, 1):
        print(f"\n[{i}/{len(asc_files)}] Processing: {asc_file.name}")
        print(f"Location: {asc_file.parent.relative_to(base_path)}")
        
        # Create output path maintaining directory structure
        relative_path = asc_file.parent.relative_to(base_path)
        output_dir = output_base / relative_path
        output_dir.mkdir(parents=True, exist_ok=True)
        
        output_file = output_dir / f"{asc_file.stem}_colored.tif"
        
        try:
            # Process with logarithmic scaling and jet colormap for better visualization
            stats = create_colored_tiff(
                str(asc_file), 
                str(output_file),
                colormap_type='jet',
                use_log_scale=True
            )
            
            print(f"✅ Success! Valid pixels: {stats['valid_count']:,}")
            processed_count += 1
            
        except Exception as e:
            print(f"❌ Error: {e}")
    
    print(f"\n🎉 Batch processing complete!")
    print(f"📊 Successfully processed: {processed_count}/{len(asc_files)} files")
    print(f"📁 Output directory: {output_base}")

def process_single_scenario(scenario_path):
    """Process all ASC files in a single scenario directory."""
    
    scenario_dir = Path(scenario_path)
    if not scenario_dir.exists():
        print(f"Error: Directory {scenario_dir} does not exist")
        return
    
    output_dir = scenario_dir / "tiff_maps"
    
    print(f"Processing scenario: {scenario_dir.name}")
    process_multiple_asc_files(
        str(scenario_dir),
        str(output_dir),
        colormap_type='jet',
        use_log_scale=True
    )

def demo_different_colormaps():
    """Demonstrate different colormap options on a sample file."""
    
    # Use the first ASC file we can find
    base_path = Path(r"c:\Users\user\source\scenarios_out_ug")
    asc_files = list(base_path.rglob("*.asc"))
    
    if not asc_files:
        print("No ASC files found for demo!")
        return
    
    sample_file = asc_files[0]
    demo_dir = base_path / "output" / "colormap_demo"
    demo_dir.mkdir(parents=True, exist_ok=True)
    
    print(f"🎨 Creating colormap demos using: {sample_file.name}")
    print("=" * 50)
    
    colormaps = [
        ('concentration', 'Custom concentration colormap'),
        ('viridis', 'Viridis (perceptually uniform)'),
        ('plasma', 'Plasma (vibrant)'),
        ('coolwarm', 'Cool-warm diverging'),
        ('jet', 'Jet (classic rainbow)')
    ]
    
    for colormap, description in colormaps:
        print(f"Creating {colormap} version...")
        output_file = demo_dir / f"{sample_file.stem}_{colormap}.tif"
        
        try:
            create_colored_tiff(
                str(sample_file),
                str(output_file),
                colormap_type=colormap,
                use_log_scale=True
            )
            print(f"✅ {description}")
        except Exception as e:
            print(f"❌ Error with {colormap}: {e}")
    
    print(f"\n📁 Demo files saved in: {demo_dir}")

def main():
    """Main function with menu options."""
    
    if len(sys.argv) > 1:
        command = sys.argv[1].lower()
        
        if command == 'all':
            process_all_scenarios()
        elif command == 'average-all':
            base_path = sys.argv[2] if len(sys.argv) > 2 else r"c:\Users\user\source\scenarios_out_ug"
            output_path = sys.argv[3] if len(sys.argv) > 3 else os.path.join(base_path, "output", "averaged_tiff_maps")
            process_all_subfolders_with_averaging(base_path, output_path)
        elif command == 'average' and len(sys.argv) > 2:
            folder_path = sys.argv[2]
            output_file = sys.argv[3] if len(sys.argv) > 3 else os.path.join(folder_path, "output", "averaged.tif")
            average_asc_files_in_folder(folder_path, output_file, 'jet', True)
        elif command == 'consolidate':
            base_path = sys.argv[2] if len(sys.argv) > 2 else r"c:\Users\user\source\scenarios_out_ug"
            output_csv = sys.argv[3] if len(sys.argv) > 3 else os.path.join(base_path, "consolidated_statistics.csv")
            consolidate_existing_csv_files(base_path, output_csv)
        elif command == 'demo':
            demo_different_colormaps()
        elif command == 'scenario' and len(sys.argv) > 2:
            process_single_scenario(sys.argv[2])
        else:
            print("Usage:")
            print("  python batch_asc_converter.py all                    # Process all ASC files")
            print("  python batch_asc_converter.py average-all [base] [out] # Smart averaging - appropriate subfolders")
            print("  python batch_asc_converter.py average <folder> [out]   # Average specific folder")
            print("  python batch_asc_converter.py consolidate [base] [out] # Consolidate CSV files into one")
            print("  python batch_asc_converter.py demo                   # Create colormap demos")
            print("  python batch_asc_converter.py scenario <path>        # Process single scenario")
    else:
        # Interactive menu
        print("🗺️  Batch ASC to TIFF Converter")
        print("=" * 40)
        print("Choose an option:")
        print("1. Process ALL ASC files in scenarios")
        print("2. Create colormap demonstration")
        print("3. Process specific scenario")
        print("4. Smart averaging - all appropriate subfolders")
        print("5. Average specific folder")
        print("6. Consolidate CSV files")
        print("7. Exit")
        
        choice = input("\nEnter choice (1-7): ").strip()
        
        if choice == '1':
            process_all_scenarios()
        elif choice == '2':
            demo_different_colormaps()
        elif choice == '3':
            scenario_path = input("Enter scenario directory path: ").strip()
            process_single_scenario(scenario_path)
        elif choice == '4':
            base_path = input("Enter base directory (or press Enter for current): ").strip()
            if not base_path:
                base_path = r"c:\Users\user\source\scenarios_out_ug"
            output_path = os.path.join(base_path, "output", "averaged_tiff_maps")
            print("\n🧠 Smart averaging will:")
            print("  • Average 'baseline 2010-15' folder directly")
            print("  • Average deepest subfolders in 'ssp1 2050' and 'ssp2 2050'")
            print("  • Create one TIFF per appropriate folder")
            print()
            process_all_subfolders_with_averaging(base_path, output_path)
        elif choice == '5':
            folder_path = input("Enter folder path to average: ").strip()
            output_file = input("Enter output file (or press Enter for auto): ").strip()
            if not output_file:
                output_file = os.path.join(folder_path, "output", "averaged.tif")
            average_asc_files_in_folder(folder_path, output_file, 'jet', True)
        elif choice == '6':
            base_path = input("Enter base directory (or press Enter for current): ").strip()
            if not base_path:
                base_path = r"c:\Users\user\source\scenarios_out_ug"
            output_csv = os.path.join(base_path, "consolidated_statistics.csv")
            consolidate_existing_csv_files(base_path, output_csv)
        elif choice == '7':
            print("Goodbye!")
        else:
            print("Invalid choice!")

if __name__ == "__main__":
    main()
