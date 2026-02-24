import React, { useState, useEffect } from 'react';
import EmissionsChart from './components/EmissionsChart';
import StatisticsLineChart from './components/StatisticsLineChart';
import FilterControls from './components/FilterControls';
import { 
  loadData, 
  processDataForChart,
  processDataForSSPTrends,
  getDataSummary,
  getFilterOptions,
  getOptionsForSource 
} from './utils/dataProcessing';
import './App.css';

function App() {
  const [rawData, setRawData] = useState([]);
  const [processedData, setProcessedData] = useState([]);
  const [summary, setSummary] = useState({});
  const [filterOptions, setFilterOptions] = useState({});
  const [filters, setFilters] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('emissions');

  // Load data on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        console.log('App: Starting data fetch...');
        setLoading(true);
        setError(null);
        
        const data = await loadData();
        console.log('App: Data received:', { dataType: typeof data, isArray: Array.isArray(data), length: data?.length });
        
        if (data && Array.isArray(data) && data.length > 0) {
          console.log('App: Processing data...');
          setRawData(data);
          
          const dataSummary = getDataSummary(data);
          console.log('App: Data summary:', dataSummary);
          setSummary(dataSummary);
          
          const options = getFilterOptions(data);
          console.log('App: Filter options:', options);
          setFilterOptions(options);
          
          // Set default filters: first source combination (should be baseline)
          const defaultFilters = {
            sourceId: options.sources[0]?.id, // Default to first source combination
          };
          setFilters(defaultFilters);
          
          // Process data with default filters
          const processed = processDataForChart(data, defaultFilters);
          console.log('App: Processed data:', { length: processed.length, sample: processed[0] });
          setProcessedData(processed);
          
          console.log('App: Data loading completed successfully');
        } else {
          const errorMsg = `No data found or data is invalid. Received: ${typeof data}, Length: ${data?.length}`;
          console.error('App:', errorMsg);
          setError(errorMsg);
        }
      } catch (err) {
        console.error('App: Failed to load data:', err);
        setError(`Failed to load data: ${err.message}. Check browser console for details.`);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Reprocess data when filters change
  useEffect(() => {
    if (rawData.length > 0) {
      const processed = processDataForChart(rawData, filters);
      setProcessedData(processed);
    }
  }, [filters, rawData]);

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  if (loading) {
    return (
      <div className="app loading">
        <div className="loading-spinner">
          <h2>Loading Pathogen Emissions Data...</h2>
          <p>Please wait while we process the data.</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app error">
        <div className="error-message">
          <h2>Error Loading Data</h2>
          <p>{error}</p>
          <div className="error-details">
            <h3>Troubleshooting Steps:</h3>
            <ol>
              <li>Ensure the consolidated_data.json file is in the public folder</li>
              <li>Check that the file is valid JSON format</li>
              <li>Verify the development server is running</li>
              <li>Open browser developer tools to see console errors</li>
              <li>Try accessing <a href="/consolidated_data.json" target="_blank">/consolidated_data.json</a> directly</li>
            </ol>
          </div>
          <button 
            onClick={() => window.location.reload()} 
            className="retry-button"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  // Generate dynamic title based on active filters
  const generateTitle = () => {
    const parts = ['ROTAVIRUS CONCENTRATIONS'];
    parts.push('for every lt of water');
    // Show selected future scenario
    // const sourceId = filters.sourceId || filterOptions.sources?.[0]?.id;
    // const selectedSource = filterOptions.sources?.find(s => s.id === sourceId);
    // if (selectedSource) {
    //   parts.push(selectedSource.name);
    // }
    
    // // Show area information
    // if (filters.countries && filters.countries.length > 0) {
    //   if (filters.countries.length === 1) {
    //     parts.push(`Area: ${filters.countries[0]}`);
    //   } else {
    //     parts.push(`Areas: ${filters.countries.length} selected`);
    //   }
    // } else {
    //   parts.push(`Areas: All ${summary.countries?.length || 112} included`);
    // }
    
    // return parts.join(' | ');
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-brand">
            <img 
              src="https://waterpath-toolkit.org/favicon-32x32.png" 
              alt="WaterPath Logo" 
              className="header-logo"
            />
            <div className="brand-text">
              <div className="brand-main">Water<span>Path</span></div>
              <span className="brand-sub">Open Reporting Suite</span>
            </div>
          </div>
          
          {/* Tab Navigation in Header */}
          <div className="tab-navigation">
            <button 
              className={`tab-button ${activeTab === 'emissions' ? 'active' : ''}`}
              onClick={() => setActiveTab('emissions')}
            >
              Sources
            </button>
            <button 
              className={`tab-button ${activeTab === 'statistics' ? 'active' : ''}`}
              onClick={() => setActiveTab('statistics')}
            >
              Concentrations
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="component-showcase">
          {/* Content changes based on active tab */}
          {activeTab === 'emissions' && (
            <div className="dashboard-layout with-sidebar">
              <aside className="sidebar">
                <FilterControls
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  filterOptions={filterOptions}
                  rawData={rawData}
                />            
              </aside>

              <div className="main-content">
                <EmissionsChart 
                  data={processedData}
                  title={generateTitle()}
                />
                
                <div className="chart-description">
                  <h3>Chart Information</h3>
                  <div className="legend-description">
                    <div className="legend-item">
                      <span className="legend-color sewered"></span>
                      <strong>Sewered Systems:</strong> Pathogen loads from urban and rural wastewater treatment plants connected to sewer systems
                    </div>
                    <div className="legend-item">
                      <span className="legend-color non-sewered"></span>
                      <strong>Non-Sewered Systems:</strong> Combined pathogen concentrations from all sanitation categories including water-based systems (septic, pit, open, unknown), pit systems (slab, no-slab), composting, bucket, and other on-site sanitation systems
                    </div>
                    <div className="legend-item">
                      <span className="legend-color livestock"></span>
                      <strong>Livestock:</strong> Direct and diffuse pathogen emissions from agricultural and livestock sources
                    </div>
                  </div>
                </div>

                <div className="data-summary">
                  <h3>Data Summary</h3>
                  <div className="summary-stats">
                    <div className="stat">
                      <span className="stat-number">{summary.totalRecords?.toLocaleString()}</span>
                      <span className="stat-label">Total Records</span>
                    </div>
                    <div className="stat">
                      <span className="stat-number">{summary.countries?.length}</span>
                      <span className="stat-label">Areas/Countries</span>
                    </div>
                    <div className="stat">
                      <span className="stat-number">{processedData.length}</span>
                      <span className="stat-label">Years Displayed</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'statistics' && (
            <div className="full-width-container">
              <StatisticsLineChart filters={filters} />
            </div>
          )}
        </div>
      </main>

      {/* <footer className="app-footer">
        <p>Data processed from {summary.totalRecords?.toLocaleString()} records across {summary.scenarios?.length} scenarios</p>
      </footer> */}
    </div>
  );
}

export default App;
