# Pathogen Emissions Visualization Dashboard

A React.js application for visualizing pathogen emissions data across different scenarios and climate models in Uganda.

## Features

- **Interactive Stacked Area Charts**: Visualize rotavirus concentrations across three categories:
  - **Sewered Systems** (blue): Emissions from wastewater treatment plants
  - **Non-Sewered Systems** (yellow): Emissions from on-site sanitation systems  
  - **Livestock** (green): Direct and diffuse emissions from agricultural sources

- **Dynamic Filtering**: Filter data by:
  - Scenario (baseline, ssp1, ssp2)
  - Year (2010, 2050)
  - RCP Climate Scenarios (rcp2.6, rcp4.5, rcp6.0)
  - Climate Models (baseline, hadgem2-es, miroc5)

- **Responsive Design**: Works on desktop and mobile devices
- **Data Processing**: Handles large datasets with 1,456+ records across 112 countries

## Technology Stack

- **React 19** with hooks
- **Vite** for fast development and building
- **Recharts** for data visualization
- **D3** utilities for data formatting
- **Modern CSS** with Grid and Flexbox

## Getting Started

### Prerequisites
- Node.js 20.17+ 
- npm 9+

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open [http://localhost:5173](http://localhost:5173) in your browser

### Build for Production

```bash
npm run build
```

## Data Structure

The application loads data from `public/consolidated_data.json` which contains:

- **1,456 records** across 112 countries in Uganda
- **42 pathogen emission columns** with different calculation methods
- **Metadata**: scenario, year, RCP, model, country information
- **Aggregated values** for sewered systems, non-sewered systems, and livestock emissions

## Project Structure

```
src/
├── components/
│   ├── EmissionsChart.jsx    # Main chart component
│   └── FilterControls.jsx    # Filter sidebar component
├── utils/
│   └── dataProcessing.js     # Data loading and processing utilities
├── App.jsx                   # Main application component
└── App.css                   # Application styles
```

## Development

- Uses modern React patterns with functional components and hooks
- Implements responsive design for various screen sizes  
- Processes large datasets efficiently with filtering and aggregation
- Formats scientific notation for large emission values
- Provides interactive tooltips and legends

## Data Categories

### Sewered Systems
- `pathogen_urb_WWTP_sewer` + `pathogen_rur_WWTP_sewer`

### Non-Sewered Systems  
- All `pathogen_urb_onsite_*` + `pathogen_rur_onsite_*` variables

### Livestock
- `pathogen_urb_dir` + `pathogen_rur_dir` + `pathogen_urb_dif` + `pathogen_rur_dif`+ Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
