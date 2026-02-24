#!/usr/bin/env python3
"""
ASC to Colored TIFF Converter
Converts ASCII grid files (.asc) to colored TIFF maps with proper georeferencing.
Specifically designed for Uganda rotavirus concentration data at 0.5-degree resolution.
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.colors as mcolors
from matplotlib.colors import LinearSegmentedColormap
import rasterio
from rasterio.transform import from_bounds
from rasterio.crs import CRS
import os
import argparse
from pathlib import Path
import warnings
import csv
from datetime import datetime

# Suppress warnings for cleaner output
warnings.filterwarnings('ignore')

def read_asc_file(asc_file_path):
    """
    Read an ASC file and return the header information and data array.
    
    Args:
        asc_file_path (str): Path to the ASC file
    
    Returns:
        tuple: (header_dict, data_array)
    """
    header = {}
    data_lines = []
    
    with open(asc_file_path, 'r') as f:
        # Read header
        for line in f:
            line = line.strip()
            if line.startswith(('NCOLS', 'NROWS', 'XLLCORNER', 'YLLCORNER', 'CELLSIZE', 'NODATA_value')):
                parts = line.split()
                key = parts[0].lower()
                value = float(parts[1]) if key != 'nodata_value' else float(parts[1])
                header[key] = value
            else:
                # This line contains data
                data_lines.append(line)
    
    # Convert data to numpy array
    data = []
    for line in data_lines:
        row = [float(x) for x in line.split()]
        data.append(row)
    
    data_array = np.array(data)
    
    # Replace NODATA values with NaN
    nodata_value = header.get('nodata_value', -9999)
    data_array[data_array == nodata_value] = np.nan
    
    return header, data_array

def create_color_scheme():
    """
    Create a color scheme suitable for rotavirus concentration data.
    
    Returns:
        matplotlib.colors.LinearSegmentedColormap: Custom colormap
    """
    # Define colors from low to high concentrations
    colors = [
        '#f7fbff',  # Very light blue (lowest values)
        '#deebf7',  # Light blue
        '#c6dbef',  # Light blue
        '#9ecae1',  # Medium blue
        '#6baed6',  # Medium blue
        '#4292c6',  # Blue
        '#2171b5',  # Dark blue
        '#08519c',  # Very dark blue
        '#08306b',  # Navy blue
        '#ff0000'   # Red (highest values)
    ]
    
    n_bins = 256
    cmap = LinearSegmentedColormap.from_list('rotavirus', colors, N=n_bins)
    return cmap

def create_concentration_colormap():
    """
    Create a specialized colormap for concentration data with better visibility.
    
    Returns:
        matplotlib.colors.LinearSegmentedColormap: Concentration colormap
    """
    # Define color segments for different concentration ranges
    colors_and_positions = [
        (0.0, '#ffffff'),   # White for very low/zero values
        (0.1, '#e6f3ff'),   # Very light blue
        (0.2, '#b3d9ff'),   # Light blue
        (0.3, '#80bfff'),   # Medium blue
        (0.4, '#4da6ff'),   # Blue
        (0.5, '#1a8cff'),   # Bright blue
        (0.6, '#0066cc'),   # Dark blue
        (0.7, '#004d99'),   # Darker blue
        (0.8, '#ffcc00'),   # Yellow for high concentrations
        (0.9, '#ff9900'),   # Orange
        (1.0, '#ff0000')    # Red for highest concentrations
    ]
    
    colors = [color for _, color in colors_and_positions]
    cmap = LinearSegmentedColormap.from_list('concentration', colors, N=256)
    return cmap

def calculate_statistics(data_array):
    """
    Calculate statistics for the data array (excluding NaN values).
    
    Args:
        data_array (numpy.ndarray): Data array
    
    Returns:
        dict: Statistics dictionary
    """
    valid_data = data_array[~np.isnan(data_array)]
    
    if len(valid_data) == 0:
        return {
            'min': 0, 'max': 1, 'mean': 0, 'std': 0, 'percentile_95': 1, 
            'valid_count': 0, 'total_count': data_array.size,
            'total_concentration': 0, 'average_concentration': 0
        }
    
    # Calculate total concentration (sum of all valid grid cells)
    total_concentration = np.sum(valid_data)
    
    # Calculate average concentration (mean of all valid grid cells)
    average_concentration = np.mean(valid_data)
    
    stats = {
        'min': np.min(valid_data),
        'max': np.max(valid_data),
        'mean': average_concentration,  # Same as average_concentration
        'std': np.std(valid_data),
        'median': np.median(valid_data),
        'percentile_95': np.percentile(valid_data, 95),
        'percentile_99': np.percentile(valid_data, 99),
        'valid_count': len(valid_data),
        'total_count': data_array.size,
        'total_concentration': total_concentration,
        'average_concentration': average_concentration
    }
    
    return stats

def create_colored_tiff(asc_file_path, output_tiff_path, colormap_type='jet', use_log_scale=False):
    """
    Convert ASC file to colored TIFF with proper georeferencing.
    
    Args:
        asc_file_path (str): Path to input ASC file
        output_tiff_path (str): Path for output TIFF file
        colormap_type (str): Type of colormap ('concentration', 'viridis', 'plasma', 'jet')
        use_log_scale (bool): Whether to use logarithmic scaling
    """
    print(f"Reading ASC file: {asc_file_path}")
    header, data_array = read_asc_file(asc_file_path)
    
    print(f"Data dimensions: {data_array.shape}")
    print(f"Grid info: {header['ncols']} cols × {header['nrows']} rows")
    print(f"Cell size: {header['cellsize']} degrees")
    print(f"Corner: ({header['xllcorner']}, {header['yllcorner']})")
    
    # Calculate statistics
    stats = calculate_statistics(data_array)
    print(f"\nData statistics:")
    print(f"  Valid pixels: {stats['valid_count']:,} / {stats['total_count']:,}")
    print(f"  Range: {stats['min']:.2e} to {stats['max']:.2e}")
    print(f"  Mean: {stats['mean']:.2e}")
    print(f"  95th percentile: {stats['percentile_95']:.2e}")
    
    # Create colormap
    if colormap_type == 'concentration':
        cmap = create_concentration_colormap()
    elif colormap_type == 'custom':
        cmap = create_color_scheme()
    else:
        cmap = plt.get_cmap(colormap_type)
    
    # Prepare data for coloring
    plot_data = data_array.copy()
    
    # Handle log scaling if requested
    if use_log_scale and stats['min'] > 0:
        print("Applying logarithmic scaling...")
        plot_data[plot_data > 0] = np.log10(plot_data[plot_data > 0])
        vmin = np.log10(stats['min']) if stats['min'] > 0 else 0
        vmax = np.log10(stats['percentile_95']) if stats['percentile_95'] > 0 else 1
    else:
        # Use linear scaling with percentile clipping for better visualization
        vmin = 0
        vmax = stats['percentile_95'] if stats['percentile_95'] > 0 else stats['max']
    
    print(f"Color scale range: {vmin:.2e} to {vmax:.2e}")
    
    # Create figure and plot
    fig, ax = plt.subplots(figsize=(12, 10))
    
    # Create the colored image
    extent = [
        header['xllcorner'], 
        header['xllcorner'] + header['ncols'] * header['cellsize'],
        header['yllcorner'], 
        header['yllcorner'] + header['nrows'] * header['cellsize']
    ]
    
    im = ax.imshow(plot_data, cmap=cmap, extent=extent, 
                   origin='upper', vmin=vmin, vmax=vmax, 
                   interpolation='nearest', aspect='equal')
    
    # Add colorbar
    cbar = plt.colorbar(im, ax=ax, shrink=0.8)
    if use_log_scale:
        cbar.set_label('Rotavirus Concentration (log10)', rotation=270, labelpad=20)
    else:
        cbar.set_label('Rotavirus Concentration', rotation=270, labelpad=20)
    
    # Set labels and title
    ax.set_xlabel('Longitude (degrees)')
    ax.set_ylabel('Latitude (degrees)')
    ax.set_title(f'Rotavirus Concentration Map - {Path(asc_file_path).stem}')
    
    # Add grid
    ax.grid(True, alpha=0.3)
    
    # Save the plot as high-resolution image first
    png_path = output_tiff_path.replace('.tif', '_preview.png')
    plt.savefig(png_path, dpi=300, bbox_inches='tight')
    print(f"Preview image saved: {png_path}")
    
    plt.close()
    
    # Now create the georeferenced TIFF
    print(f"Creating georeferenced TIFF...")
    
    # Calculate transform
    transform = from_bounds(
        header['xllcorner'], 
        header['yllcorner'],
        header['xllcorner'] + header['ncols'] * header['cellsize'],
        header['yllcorner'] + header['nrows'] * header['cellsize'],
        int(header['ncols']), 
        int(header['nrows'])
    )
    
    # Normalize data to 0-255 for RGB output
    normalized_data = np.zeros_like(plot_data)
    valid_mask = ~np.isnan(plot_data)
    
    if np.any(valid_mask):
        normalized_data[valid_mask] = ((plot_data[valid_mask] - vmin) / (vmax - vmin) * 255).clip(0, 255)
        normalized_data[~valid_mask] = 0  # Set NaN to black
    
    # Apply colormap to get RGB values
    colored_data = cmap(normalized_data / 255.0)
    rgb_data = (colored_data[:, :, :3] * 255).astype(np.uint8)
    
    # Set transparent pixels for no-data areas
    alpha = np.ones((*rgb_data.shape[:2], 1), dtype=np.uint8) * 255
    alpha[~valid_mask] = 0  # Transparent for no-data
    
    rgba_data = np.concatenate([rgb_data, alpha], axis=2)
    
    # Write TIFF file
    with rasterio.open(
        output_tiff_path,
        'w',
        driver='GTiff',
        height=int(header['nrows']),
        width=int(header['ncols']),
        count=4,  # RGBA
        dtype=rasterio.uint8,
        crs=CRS.from_epsg(4326),  # WGS84
        transform=transform,
        compress='lzw'
    ) as dst:
        for i in range(4):  # Write RGBA bands
            dst.write(rgba_data[:, :, i], i + 1)
    
    print(f"Georeferenced TIFF saved: {output_tiff_path}")
    
    return stats

def process_multiple_asc_files(input_dir, output_dir, pattern="*.asc", **kwargs):
    """
    Process multiple ASC files in a directory.
    
    Args:
        input_dir (str): Input directory containing ASC files
        output_dir (str): Output directory for TIFF files
        pattern (str): File pattern to match
        **kwargs: Additional arguments for create_colored_tiff
    """
    input_path = Path(input_dir)
    output_path = Path(output_dir)
    output_path.mkdir(parents=True, exist_ok=True)
    
    asc_files = list(input_path.glob(pattern))
    print(f"Found {len(asc_files)} ASC files to process")
    
    for i, asc_file in enumerate(asc_files, 1):
        print(f"\n[{i}/{len(asc_files)}] Processing: {asc_file.name}")
        
        output_tiff = output_path / f"{asc_file.stem}.tif"
        
        try:
            stats = create_colored_tiff(str(asc_file), str(output_tiff), **kwargs)
            print(f"✅ Successfully processed: {asc_file.name}")
        except Exception as e:
            print(f"❌ Error processing {asc_file.name}: {e}")
    
    print(f"\n🎉 Batch processing complete! Output files in: {output_path}")

def average_asc_files_in_folder(folder_path, output_tiff_path, colormap_type='jet', use_log_scale=False):
    """
    Calculate the average of all ASC files in a folder and create a single colored TIFF.
    
    Args:
        folder_path (str): Path to folder containing ASC files
        output_tiff_path (str): Path for output averaged TIFF file
        colormap_type (str): Type of colormap ('jet', 'viridis', etc.)
        use_log_scale (bool): Whether to use logarithmic scaling
    
    Returns:
        dict: Statistics about the averaged data
    """
    folder_path = Path(folder_path)
    asc_files = list(folder_path.glob("*.asc"))
    
    if not asc_files:
        print(f"No ASC files found in {folder_path}")
        return None
    
    print(f"Averaging {len(asc_files)} ASC files in: {folder_path.name}")
    
    # Read first file to get dimensions and header
    header, first_data = read_asc_file(str(asc_files[0]))
    data_shape = first_data.shape
    
    # Initialize arrays for sum and count
    data_sum = np.zeros(data_shape, dtype=np.float64)
    data_count = np.zeros(data_shape, dtype=np.int32)
    
    # Process each ASC file
    for i, asc_file in enumerate(asc_files):
        print(f"  Processing {i+1}/{len(asc_files)}: {asc_file.name}")
        
        try:
            file_header, file_data = read_asc_file(str(asc_file))
            
            # Check dimensions match
            if file_data.shape != data_shape:
                print(f"  Warning: {asc_file.name} has different dimensions, skipping")
                continue
            
            # Add valid data to sum
            valid_mask = ~np.isnan(file_data)
            data_sum[valid_mask] += file_data[valid_mask]
            data_count[valid_mask] += 1
            
        except Exception as e:
            print(f"  Error reading {asc_file.name}: {e}")
            continue
    
    # Calculate average (only where we have data)
    averaged_data = np.full(data_shape, np.nan)
    valid_average_mask = data_count > 0
    averaged_data[valid_average_mask] = data_sum[valid_average_mask] / data_count[valid_average_mask]
    
    # Calculate statistics
    stats = calculate_statistics(averaged_data)
    print(f"\nAveraged data statistics:")
    print(f"  Files processed: {len(asc_files)}")
    print(f"  Valid pixels: {stats['valid_count']:,} / {stats['total_count']:,}")
    print(f"  Range: {stats['min']:.2e} to {stats['max']:.2e}")
    print(f"  Mean: {stats['mean']:.2e}")
    print(f"  95th percentile: {stats['percentile_95']:.2e}")
    print(f"  Total concentration: {stats['total_concentration']:.2e}")
    print(f"  Average concentration: {stats['average_concentration']:.2e}")
    
    # Save statistics to CSV file
    csv_path = Path(output_tiff_path).with_suffix('.csv')
    save_statistics_to_csv(csv_path, stats, len(asc_files), folder_path.name)
    
    # Create temporary ASC file with averaged data
    temp_asc_path = folder_path / "temp_averaged.asc"
    
    # Write temporary ASC file
    with open(temp_asc_path, 'w') as f:
        f.write(f"NCOLS {int(header['ncols'])}\n")
        f.write(f"NROWS {int(header['nrows'])}\n")
        f.write(f"XLLCORNER {header['xllcorner']}\n")
        f.write(f"YLLCORNER {header['yllcorner']}\n")
        f.write(f"CELLSIZE {header['cellsize']}\n")
        f.write(f"NODATA_value -9999\n")
        
        # Write data (replace NaN with -9999)
        for row in averaged_data:
            row_str = ' '.join(['-9999' if np.isnan(val) else f'{val}' for val in row])
            f.write(row_str + '\n')
    
    # Create colored TIFF from averaged data
    print(f"Creating averaged TIFF: {output_tiff_path}")
    create_colored_tiff(str(temp_asc_path), output_tiff_path, colormap_type, use_log_scale)
    
    # Clean up temporary file
    temp_asc_path.unlink()
    
    print(f"✅ Averaged TIFF created: {output_tiff_path}")
    
    return stats

def save_statistics_to_csv(csv_path, stats, files_processed, scenario_name):
    """
    Save statistics to a CSV file.
    
    Args:
        csv_path (Path): Path to save the CSV file
        stats (dict): Statistics dictionary
        files_processed (int): Number of files processed
        scenario_name (str): Name of the scenario/folder
    """
    # Prepare data for CSV
    csv_data = {
        'scenario': scenario_name,
        'min_concentration': stats['min'],
        'max_concentration': stats['max'],
        'mean_concentration': stats['mean'],
        'median_concentration': stats['median'],
        'std_concentration': stats['std'],
        'percentile_95': stats['percentile_95'],
        'percentile_99': stats['percentile_99'],
        'total_concentration': stats['total_concentration'],
        'average_concentration': stats['average_concentration']
    }
    
    # Write to CSV
    with open(csv_path, 'w', newline='', encoding='utf-8') as csvfile:
        fieldnames = csv_data.keys()
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        
        writer.writeheader()
        writer.writerow(csv_data)
    
    print(f"📊 Statistics saved to: {csv_path}")

def find_folders_to_average(base_path):
    """
    Find all folders that should be averaged, handling different folder structures:
    - Direct folders (e.g., "baseline 2010-15") with ASC files directly
    - Scenario folders (e.g., "ssp1 2050") with nested subfolders containing ASC files
    
    Args:
        base_path (Path): Base directory to search
    
    Returns:
        list: List of folder paths that contain ASC files and should be averaged
    """
    base_path = Path(base_path)
    folders_to_average = []
    
    # Check each immediate subdirectory
    for item in base_path.iterdir():
        if not item.is_dir():
            continue
            
        # Check if this folder contains ASC files directly
        asc_files = list(item.glob("*.asc"))
        if asc_files:
            # This is a direct folder like "baseline 2010-15"
            folders_to_average.append(item)
            print(f"📁 Direct folder found: {item.name} ({len(asc_files)} ASC files)")
        else:
            # This might be a scenario folder with subfolders
            # Find all deepest subfolders containing ASC files
            subfolders_with_asc = []
            for subfolder in item.rglob("*"):
                if subfolder.is_dir() and list(subfolder.glob("*.asc")):
                    # Check if this is the deepest level (no subdirs with ASC files)
                    has_asc_subfolders = any(
                        subsubfolder.is_dir() and list(subsubfolder.glob("*.asc"))
                        for subsubfolder in subfolder.iterdir()
                    )
                    if not has_asc_subfolders:
                        subfolders_with_asc.append(subfolder)
            
            if subfolders_with_asc:
                print(f"📁 Scenario folder found: {item.name} ({len(subfolders_with_asc)} subfolders to average)")
                folders_to_average.extend(subfolders_with_asc)
    
    return folders_to_average

def process_all_subfolders_with_averaging(base_path, output_base_path):
    """
    Process all subfolders intelligently, creating averaged TIFF files for each.
    Handles both direct folders and nested scenario structures.
    
    Args:
        base_path (str): Base directory containing scenario folders
        output_base_path (str): Base output directory
    """
    base_path = Path(base_path)
    output_base_path = Path(output_base_path)
    output_base_path.mkdir(parents=True, exist_ok=True)
    
    print("🗺️  Creating Averaged TIFF Maps for All Subfolders")
    print("=" * 60)
    
    # Find all folders that should be averaged
    folders_to_average = find_folders_to_average(base_path)
    
    print(f"\nFound {len(folders_to_average)} folders to average:")
    for folder in folders_to_average:
        asc_count = len(list(folder.glob("*.asc")))
        print(f"  • {folder.relative_to(base_path)} ({asc_count} ASC files)")
    
    processed_count = 0
    all_statistics = []  # Store all statistics for consolidated CSV
    
    for i, folder in enumerate(folders_to_average, 1):
        print(f"\n[{i}/{len(folders_to_average)}] Processing: {folder.relative_to(base_path)}")
        
        # Create output path maintaining directory structure
        relative_path = folder.relative_to(base_path)
        output_folder = output_base_path / relative_path
        output_folder.mkdir(parents=True, exist_ok=True)
        
        # Create output filename based on folder structure
        if len(relative_path.parts) == 1:
            # Direct folder like "baseline 2010-15"
            folder_name = relative_path.parts[0].replace(" ", "_")
        else:
            # Nested folder like "ssp1 2050/rcp2.6/hadgem2-es"
            folder_name = "_".join(relative_path.parts).replace(" ", "_")
        
        output_file = output_folder / f"{folder_name}_averaged.tif"
        
        try:
            stats = average_asc_files_in_folder(
                str(folder),
                str(output_file),
                colormap_type='jet',
                use_log_scale=True
            )
            
            if stats:
                processed_count += 1
                print(f"✅ Success! Averaged {stats['valid_count']:,} pixels")
                
                # Add scenario information to statistics
                stats['scenario_name'] = folder_name
                stats['scenario_path'] = str(relative_path)
                stats['files_processed'] = len(list(folder.glob("*.asc")))
                all_statistics.append(stats)
            
        except Exception as e:
            print(f"❌ Error processing {folder.name}: {e}")
    
    # Save consolidated statistics CSV at root folder
    if all_statistics:
        root_consolidated_csv = base_path / "consolidated_statistics.csv"
        save_consolidated_statistics(root_consolidated_csv, all_statistics)
        
        # Also save in output folder for consistency
        output_consolidated_csv = output_base_path / "consolidated_statistics.csv"
        save_consolidated_statistics(output_consolidated_csv, all_statistics)
    
    print(f"\n🎉 Averaging complete!")
    print(f"📊 Successfully processed: {processed_count}/{len(folders_to_average)} folders")
    print(f"📁 Output directory: {output_base_path}")
    if all_statistics:
        print(f"📈 Root consolidated CSV: {root_consolidated_csv}")
        print(f"📈 Output consolidated CSV: {output_consolidated_csv}")

def consolidate_existing_csv_files(base_path, output_path):
    """
    Consolidate all existing CSV files from the output directory into one master CSV.
    
    Args:
        base_path (str): Base directory to search for CSV files
        output_path (str): Path for the consolidated CSV file
    """
    base_path = Path(base_path)
    
    # Find all CSV files in the averaged_tiff_maps directory
    csv_files = list(base_path.rglob("output/averaged_tiff_maps/**/*.csv"))
    
    # Exclude the consolidated CSV files themselves
    csv_files = [f for f in csv_files if not f.name.startswith('consolidated')]
    
    if not csv_files:
        print("No CSV files found in output directories")
        return
    
    print(f"📊 Found {len(csv_files)} CSV files to consolidate")
    
    consolidated_data = []
    
    for csv_file in csv_files:
        try:
            with open(csv_file, 'r', encoding='utf-8') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    # Add file path information
                    row['source_file'] = str(csv_file.relative_to(base_path))
                    consolidated_data.append(row)
                    print(f"  ✅ Added: {csv_file.name}")
        except Exception as e:
            print(f"  ❌ Error reading {csv_file.name}: {e}")
    
    if consolidated_data:
        # Sort by scenario name
        consolidated_data.sort(key=lambda x: x.get('scenario', ''))
        
        # Write consolidated CSV
        with open(output_path, 'w', newline='', encoding='utf-8') as csvfile:
            if consolidated_data:
                fieldnames = consolidated_data[0].keys()
                writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
                
                writer.writeheader()
                writer.writerows(consolidated_data)
        
        print(f"\n📈 Consolidated CSV created: {output_path}")
        print(f"📊 Combined {len(consolidated_data)} scenario records")
    else:
        print("No data found to consolidate")

def save_consolidated_statistics(csv_path, all_statistics):
    """
    Save consolidated statistics from all scenarios to a single CSV file.
    
    Args:
        csv_path (Path): Path to save the consolidated CSV file
        all_statistics (list): List of statistics dictionaries from all scenarios
    """
    if not all_statistics:
        return
    
    # Prepare consolidated data
    consolidated_data = []
    
    for stats in all_statistics:
        row = {
            'scenario_name': stats['scenario_name'],
            'scenario_path': stats['scenario_path'],
            'min_concentration': stats['min'],
            'max_concentration': stats['max'],
            'mean_concentration': stats['mean'],
            'median_concentration': stats['median'],
            'std_concentration': stats['std'],
            'percentile_95': stats['percentile_95'],
            'percentile_99': stats['percentile_99'],
            'total_concentration': stats['total_concentration'],
            'average_concentration': stats['average_concentration']
        }
        consolidated_data.append(row)
    
    # Sort by scenario name for better organization
    consolidated_data.sort(key=lambda x: x['scenario_name'])
    
    # Write to CSV
    with open(csv_path, 'w', newline='', encoding='utf-8') as csvfile:
        if consolidated_data:
            fieldnames = consolidated_data[0].keys()
            writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
            
            writer.writeheader()
            writer.writerows(consolidated_data)
    
    print(f"📈 Consolidated statistics saved to: {csv_path}")
    print(f"📊 Contains data for {len(consolidated_data)} scenarios")

def main():
    """Main function with command-line interface."""
    parser = argparse.ArgumentParser(description='Convert ASC files to colored TIFF maps')
    parser.add_argument('input', help='Input ASC file or directory')
    parser.add_argument('-o', '--output', help='Output TIFF file or directory')
    parser.add_argument('-c', '--colormap', default='jet', 
                       choices=['concentration', 'custom', 'viridis', 'plasma', 'jet', 'coolwarm'],
                       help='Colormap to use')
    parser.add_argument('--log', action='store_true', help='Use logarithmic scaling')
    parser.add_argument('--batch', action='store_true', help='Process all ASC files in input directory')
    parser.add_argument('--average', action='store_true', help='Average all ASC files in folder into single TIFF')
    parser.add_argument('--average-all', action='store_true', help='Average ASC files in all subfolders')
    parser.add_argument('--consolidate-csv', action='store_true', help='Consolidate existing CSV files into one master CSV')
    
    args = parser.parse_args()
    
    input_path = Path(args.input)
    
    if args.average_all:
        # Average all subfolders
        output_dir = args.output or str(input_path / 'output' / 'averaged_tiff_maps')
        process_all_subfolders_with_averaging(str(input_path), output_dir)
    elif args.consolidate_csv:
        # Consolidate existing CSV files
        output_csv = args.output or str(input_path / 'consolidated_statistics.csv')
        consolidate_existing_csv_files(str(input_path), output_csv)
    elif args.average and input_path.is_dir():
        # Average single folder
        if args.output:
            output_tiff = args.output
        else:
            output_dir = input_path / 'output' / 'averaged_tiff_maps'
            output_dir.mkdir(parents=True, exist_ok=True)
            output_tiff = str(output_dir / f"{input_path.name}_averaged.tif")
        
        print("🗺️  ASC Files Averaging")
        print("=" * 50)
        
        stats = average_asc_files_in_folder(
            str(input_path),
            output_tiff,
            colormap_type=args.colormap,
            use_log_scale=args.log
        )
        
        if stats:
            print(f"\n✅ Averaging complete!")
            print(f"📁 Output: {output_tiff}")
    elif args.batch and input_path.is_dir():
        # Batch processing
        output_dir = args.output or str(input_path / 'output' / 'tiff_maps')
        process_multiple_asc_files(
            str(input_path), 
            output_dir, 
            colormap_type=args.colormap,
            use_log_scale=args.log
        )
    else:
        # Single file processing
        if not input_path.exists():
            print(f"Error: Input file {input_path} does not exist")
            return
        
        if args.output:
            output_tiff = args.output
        else:
            output_dir = input_path.parent / 'output' / 'single_conversions'
            output_dir.mkdir(parents=True, exist_ok=True)
            output_tiff = str(output_dir / input_path.with_suffix('.tif').name)
        
        print("🗺️  ASC to Colored TIFF Converter")
        print("=" * 50)
        
        stats = create_colored_tiff(
            str(input_path), 
            output_tiff,
            colormap_type=args.colormap,
            use_log_scale=args.log
        )
        
        print(f"\n✅ Conversion complete!")
        print(f"📁 Output: {output_tiff}")

if __name__ == "__main__":
    # If run without arguments, provide interactive mode
    import sys
    if len(sys.argv) == 1:
        print("🗺️  ASC to Colored TIFF Converter")
        print("=" * 50)
        
        # Interactive mode - process the current file
        current_asc = r"c:\Users\user\source\scenarios_out_ug\ssp2 2050\rcp6.0\miroc5\total_concentration_rotavirusnov1.asc"
        output_tiff = current_asc.replace('.asc', '_colored.tif')
        
        if os.path.exists(current_asc):
            print(f"Processing current file: {Path(current_asc).name}")
            stats = create_colored_tiff(current_asc, output_tiff, colormap_type='jet', use_log_scale=True)
            print(f"\n✅ Conversion complete!")
            print(f"📁 Output: {output_tiff}")
        else:
            print("No ASC file found. Please run with arguments:")
            print("python asc_to_tiff_converter.py <input.asc> [-o output.tif] [--log] [-c colormap]")
            print("python asc_to_tiff_converter.py <folder> --average [--log]")
            print("python asc_to_tiff_converter.py <base_folder> --average-all")
    else:
        main()
