import React from 'react';
import { getOptionsForSource } from '../utils/dataProcessing';

const FilterControls = ({ 
  filters, 
  onFilterChange, 
  filterOptions,
  rawData,
  className = "filter-controls"
}) => {
  const handleFilterChange = (filterType, value) => {
    onFilterChange({
      ...filters,
      [filterType]: value === 'all' ? null : value
    });
  };

  const handleCountryChange = (country) => {
    const currentCountries = filters.countries || [];
    let newCountries;
    
    if (currentCountries.includes(country)) {
      newCountries = currentCountries.filter(c => c !== country);
    } else {
      newCountries = [...currentCountries, country];
    }
    
    onFilterChange({
      ...filters,
      countries: newCountries.length > 0 ? newCountries : null
    });
  };

  const hasActiveFilters = () => {
    return (filters.countries && filters.countries.length > 0) ||
           filters.scenario || 
           filters.rcp || 
           filters.model;
    // Note: sourceFile is always required, so not counted as an "active filter"
  };
  
  // Prevent rendering if filterOptions is not loaded yet
  if (!filterOptions || !filterOptions.sources) {
    return <div className={className}>Loading filters...</div>;
  }
  
  // Get available options for the selected source combination
  const selectedSourceId = filters.sourceId || filterOptions.sources?.[0]?.id;
  let availableOptions = {
    scenarios: filterOptions.scenarios,
    rcps: filterOptions.rcps,
    models: filterOptions.models
  };
  
  if (rawData && selectedSourceId) {
    availableOptions = getOptionsForSource(rawData, selectedSourceId);
  }

  return (
    <div className={className}>
      <h3>Filter Controls</h3>
      
      {/* Source Combination Filter - Required, no "All" option */}
      <div className="filter-group primary-filter">
        <label htmlFor="source-select">Future Scenario (Required):</label>
        <select
          id="source-select"
          value={filters.sourceId || filterOptions.sources?.[0]?.id || ''}
          onChange={(e) => handleFilterChange('sourceId', e.target.value)}
        >
          {filterOptions.sources?.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </select>
        
        {/* Show details about selected source */}
        {filterOptions.sources && (
          <div className="source-file-info">
            <small>
              <strong>Note:</strong> Baseline scenario: 2010.
            </small>
            {(() => {
              const selectedId = filters.sourceId || filterOptions.sources?.[0]?.id;
              const sourceDetails = filterOptions.sources.find(s => s.id === selectedId);
              if (sourceDetails) {
                return (
                  <small>
                    <br />
                    <strong>Scenario selected:</strong> {sourceDetails.scenario.toUpperCase()} - 
                    {sourceDetails.rcp.toUpperCase()} - {sourceDetails.model.toUpperCase()} - 
                    Year {sourceDetails.year}
                  </small>
                );
              }
              return null;
            })()}
          </div>
        )}
      </div>

      {/* SSP Scenario Filter */}
      {/* <div className="filter-group">
        <label htmlFor="scenario-select">SSP Scenario:</label>
        <select
          id="scenario-select"
          value={filters.scenario || 'all'}
          onChange={(e) => handleFilterChange('scenario', e.target.value)}
        >
          <option value="all">All Available Scenarios</option>
          {availableOptions.scenarios.map(scenario => (
            <option key={scenario} value={scenario}>
              {scenario.toUpperCase()}
            </option>
          ))}
        </select>
      </div> */}

      {/* RCP Scenario Filter */}
      {/* <div className="filter-group">
        <label htmlFor="rcp-select">RCP Scenario:</label>
        <select
          id="rcp-select"
          value={filters.rcp || 'all'}
          onChange={(e) => handleFilterChange('rcp', e.target.value)}
          disabled={availableOptions.rcps.length <= 1 || availableOptions.rcps.every(rcp => rcp === 'N/A')}
        >
          <option value="all">All Available RCP Scenarios</option>
          {availableOptions.rcps.filter(rcp => rcp !== 'N/A').map(rcp => (
            <option key={rcp} value={rcp}>
              {rcp.toUpperCase()}
            </option>
          ))}
        </select>
        {availableOptions.rcps.every(rcp => rcp === 'N/A') && (
          <small className="filter-note">No RCP scenarios in selected source file</small>
        )}
      </div> */}

      {/* Climate Model Filter */}
      {/* <div className="filter-group">
        <label htmlFor="model-select">Climate Model:</label>
        <select
          id="model-select"
          value={filters.model || 'all'}
          onChange={(e) => handleFilterChange('model', e.target.value)}
          disabled={availableOptions.models.length <= 1 || availableOptions.models.every(model => model === 'baseline')}
        >
          <option value="all">All Available Models</option>
          {availableOptions.models.filter(model => model !== 'baseline').map(model => (
            <option key={model} value={model}>
              {model.toUpperCase()}
            </option>
          ))}
        </select>
        {availableOptions.models.every(model => model === 'baseline') && (
          <small className="filter-note">Only baseline model in selected source file</small>
        )}
      </div> */}

      {/* Countries/Areas Filter */}
      <div className="filter-group">
        <label>
          Areas/Countries ({filters.countries?.length || 'All'} selected):
          {/* <small className="filter-note">Leave empty to include all {filterOptions.countries?.length} areas</small> */}
        </label>
        <div className="countries-container">
          <div className="countries-actions">
            <button 
              type="button"
              onClick={() => onFilterChange({ ...filters, countries: filterOptions.countries })}
              className="select-all-btn"
            >
              Select All
            </button>
            <button 
              type="button"
              onClick={() => onFilterChange({ ...filters, countries: [] })}
              className="select-none-btn"
            >
              Deselect All
            </button>
            <button 
              type="button"
              onClick={() => onFilterChange({ ...filters, countries: null })}
              className="select-none-btn"
              disabled={!filters.countries || filters.countries.length === 0}
            >
              Show All Areas
            </button>
          </div>
          <div className="countries-list">
            {filterOptions.countries.slice(0, 20).map(country => (
              <label key={country} className="country-checkbox">
                <input
                  type="checkbox"
                  checked={(filters.countries || []).includes(country)}
                  onChange={() => handleCountryChange(country)}
                />
                <span className="country-name">{country}</span>
              </label>
            ))}
            {filterOptions.countries.length > 20 && (
              <div className="countries-note">
                Showing first 20 of {filterOptions.countries.length} areas. 
                Use "Select All" to include all areas.
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Active Filters Display */}
      {/* <div className="filter-info">
        <div className="active-filters">
          <strong>Active Filters:</strong>
          <div className="filter-tags">
            <span className="filter-tag baseline-tag">
              Baseline 2010 (always shown)
            </span>
            <span className="filter-tag primary-tag">
              {(() => {
                const selectedId = filters.sourceId || filterOptions.sources?.[0]?.id;
                const source = filterOptions.sources?.find(s => s.id === selectedId);
                return source ? `Future: ${source.name}` : 'Loading...';
              })()}
            </span>
            {filters.scenario && <span className="filter-tag">SSP: {filters.scenario}</span>}
            {filters.rcp && <span className="filter-tag">RCP: {filters.rcp}</span>}
            {filters.model && <span className="filter-tag">Model: {filters.model}</span>}
            {filters.countries && filters.countries.length > 0 ? (
              <span className="filter-tag">
                Areas: {filters.countries.length} selected
              </span>
            ) : (
              <span className="filter-tag default-tag">
                Areas: All {filterOptions.countries?.length} included
              </span>
            )}
            {!hasActiveFilters() && (
              <span className="filter-tag">No additional filters applied</span>
            )}
          </div>
        </div>
      </div> */}
      
      {/* <button 
        className="reset-filters-btn"
        onClick={() => onFilterChange({ sourceId: filters.sourceId })}
        disabled={!hasActiveFilters()}
      >
        Reset Filters (Keep Source File)
      </button> */}
    </div>
  );
};

export default FilterControls;
