# ASC to TIFF Converter - User Guide

## Overview
These scripts convert ASCII grid (.asc) files to colored TIFF maps with proper georeferencing. Perfect for visualizing Uganda rotavirus concentration data at 0.5-degree resolution. **Updated with map orientation fix, jet colormap default, and averaging functionality.**

## Files Created
- `asc_to_tiff_converter.py` - Main conversion script
- `batch_asc_converter.py` - Batch processing script

## Quick Start

### Convert Single File
```bash
# Basic conversion (now uses jet colormap by default)
python asc_to_tiff_converter.py input.asc

# With custom output name
python asc_to_tiff_converter.py input.asc -o output.tif

# With logarithmic scaling (recommended for concentration data)
python asc_to_tiff_converter.py input.asc --log

# With different colormap
python asc_to_tiff_converter.py input.asc -c viridis --log
```

### Average Multiple Files
```bash
# Smart averaging - handles different folder structures automatically
python asc_to_tiff_converter.py "baseline 2010-15" --average --log

# Average all subfolders intelligently 
python asc_to_tiff_converter.py . --average-all
```

**Smart Averaging Logic:**
- `"baseline 2010-15"` → Averages 12 ASC files directly in this folder
- `"ssp1 2050"` → Finds 6 deepest subfolders, averages each separately:
  - `ssp1 2050/rcp2.6/hadgem2-es/` (12 files → 1 average)
  - `ssp1 2050/rcp2.6/miroc5/` (12 files → 1 average)
  - `ssp1 2050/rcp4.5/hadgem2-es/` (12 files → 1 average)
  - etc.

### Batch Processing
```bash
# Process all ASC files in scenarios
python batch_asc_converter.py all

# Smart averaging - handles both direct and nested folders
python batch_asc_converter.py average-all

# Average specific folder
python batch_asc_converter.py average "path/to/folder"

# Create colormap demonstration
python batch_asc_converter.py demo

# Process specific scenario folder
python batch_asc_converter.py scenario "path/to/scenario"
```

**Smart Averaging Results:**
- **1 baseline average** from `"baseline 2010-15"` (12 monthly files)
- **12 scenario averages** from nested subfolders:
  - 6 from `"ssp1 2050"` (each RCP/model combination)
  - 6 from `"ssp2 2050"` (each RCP/model combination)
- **Total: 13 averaged TIFF maps** representing different scenarios

## Features

### 🧠 Smart Averaging System
The system intelligently handles different folder structures:
- **Direct folders** (e.g., `"baseline 2010-15"`) - averages ASC files directly in the folder
- **Scenario folders** (e.g., `"ssp1 2050"`, `"ssp2 2050"`) - finds and averages deepest subfolders containing ASC files
- **Automatic detection** - no manual configuration needed
- **Preserves structure** - maintains original folder hierarchy in output

### 🎨 Color Schemes Available
- **jet** (default) - Classic rainbow colormap, great for concentration data
- **viridis** - Perceptually uniform, colorblind-friendly
- **plasma** - Vibrant purple-pink-yellow
- **coolwarm** - Blue-white-red diverging
- **concentration** - Custom scheme for concentration data

### 📊 Data Processing
- **Logarithmic scaling** - Better visualization of wide data ranges
- **Percentile clipping** - Uses 95th percentile for better contrast
- **NaN handling** - Transparent pixels for no-data areas
- **Statistics reporting** - Shows data range, mean, percentiles
- **✨ NEW: Averaging** - Calculate mean across multiple ASC files
- **📈 CSV Export** - Statistics saved alongside TIFF and PNG files

### 🗺️ Output Options
- **Georeferenced TIFF** - Proper coordinate system (WGS84)
- **RGBA format** - With transparency for no-data areas
- **Preview PNG** - High-resolution preview image
- **Statistics CSV** - Concentration statistics per scenario
- **Compressed** - LZW compression for smaller files
- **✅ Fixed orientation** - Maps now display correctly (not upside down)

## CSV Statistics Output

Each averaged scenario generates a CSV file with concentration statistics:

### CSV Columns
- **scenario**: Scenario name (e.g., "baseline_2010-15", "ssp1_2050_rcp2.6_hadgem2-es")
- **min_concentration**: Minimum concentration value in the grid
- **max_concentration**: Maximum concentration value in the grid
- **mean_concentration**: Average concentration across all valid grid cells
- **median_concentration**: Median concentration value
- **std_concentration**: Standard deviation of concentration values
- **percentile_95**: 95th percentile concentration value
- **percentile_99**: 99th percentile concentration value
- **total_concentration**: Sum of all concentration values (total load)
- **average_concentration**: Same as mean_concentration

### Output Files
For each scenario, three files are created:
- `scenario_name_averaged.tif` - Georeferenced TIFF map
- `scenario_name_averaged_preview.png` - High-resolution preview image
- `scenario_name_averaged.csv` - Concentration statistics
- `consolidated_statistics.csv` - Combined statistics from all scenarios

## File Structure

Your directory structure:
```
scenarios_out_ug/
├── baseline 2010-15/
│   ├── *.asc files
│   └── *.csv files
├── ssp1 2050/
│   ├── rcp2.6/
│   │   ├── hadgem2-es/*.asc
│   │   └── miroc5/*.asc
│   ├── rcp4.5/...
│   └── rcp6.0/...
├── ssp2 2050/...
└── output/                    # All generated files
    ├── tiff_maps/            # Individual conversions
    ├── averaged_tiff_maps/   # Smart averaged maps
    ├── colormap_demo/        # Colormap examples
    └── single_conversions/   # Single file outputs
```

## Examples

### Example 1: Convert current file with log scaling
```bash
python asc_to_tiff_converter.py "ssp2 2050/rcp6.0/miroc5/total_concentration_rotavirusnov1.asc" --log
```

### Example 2: Batch process all files
```bash
python batch_asc_converter.py all
```

### Example 3: Compare different colormaps
```bash
python batch_asc_converter.py demo
```

## Technical Details

### Input Format (ASC)
- Header with NCOLS, NROWS, XLLCORNER, YLLCORNER, CELLSIZE, NODATA_value
- Grid data in space-separated format
- NODATA values (-9999) converted to transparent pixels

### Output Format (TIFF)
- 4-band RGBA (Red, Green, Blue, Alpha)
- WGS84 coordinate system (EPSG:4326)
- LZW compression
- Proper geospatial metadata

### Color Scaling
- Linear scaling: Direct value-to-color mapping
- Log scaling: log10(value) for better visualization of exponential data
- Percentile clipping: Uses 95th percentile as maximum for better contrast

## Tips for Best Results

1. **Use logarithmic scaling** for concentration data (wide value ranges)
2. **Choose appropriate colormap**:
   - `concentration` for general use
   - `viridis` for scientific publications
   - `coolwarm` for diverging data
3. **Check statistics** in output to understand your data range
4. **Preview images** are created automatically for quick viewing

## Troubleshooting

### Common Issues
- **"No valid data"** - Check if ASC file has valid (non-NODATA) values
- **"Coordinate system errors"** - Ensure ASC header is properly formatted
- **"Memory issues"** - Large files may need more RAM

### Getting Help
Check the console output for detailed statistics and error messages.

## File Locations
- Scripts: `c:\Users\user\source\scenarios_out_ug\`
- Input: Various subdirectories with *.asc files
- Output: `output/` directory with organized subdirectories:
  - `output/tiff_maps/` - Individual file conversions
  - `output/averaged_tiff_maps/` - Smart averaged maps  
  - `output/colormap_demo/` - Colormap comparison files
  - `output/single_conversions/` - Single file outputs
