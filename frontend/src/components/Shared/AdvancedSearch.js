import React, { useState, useEffect, useCallback, useRef } from 'react';
import { MagnifyingGlassIcon, XMarkIcon, FunnelIcon, ClockIcon } from '@heroicons/react/24/outline';

const AdvancedSearch = ({
  onSearch,
  onFilterChange,
  placeholder = "Search by name, ID, or department...",
  showFilters = true,
  showHistory = true,
  debounceDelay = 500,
  className = "",
  initialFilters = {},
  filterOptions = {
    departments: ['all', 'engineering', 'sales', 'hr', 'finance', 'marketing'],
    statuses: ['all', 'present', 'absent', 'late', 'half_day', 'on_leave'],
    dateRanges: ['all', 'today', 'week', 'month', 'custom']
  },
  disabled = false
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [searchHistory, setSearchHistory] = useState([]);
  const [showHistoryDropdown, setShowHistoryDropdown] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeFiltersCount, setActiveFiltersCount] = useState(0);
  
  const inputRef = useRef(null);
  const historyRef = useRef(null);
  const debouncedSearchRef = useRef(null);

  // Load search history from localStorage on mount
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem('attendance-search-history');
      if (savedHistory) {
        setSearchHistory(JSON.parse(savedHistory));
      }
    } catch (error) {
      console.error('Error loading search history:', error);
    }
  }, []);

  // Calculate active filters count
  useEffect(() => {
    let count = 0;
    if (filters.department && filters.department !== 'all') count++;
    if (filters.status && filters.status !== 'all') count++;
    if (filters.dateRange && filters.dateRange !== 'all') count++;
    if (filters.startDate) count++;
    if (filters.endDate) count++;
    setActiveFiltersCount(count);
  }, [filters]);

  // Debounced search with cleanup
  const debouncedSearch = useCallback((searchTerm) => {
    if (debouncedSearchRef.current) {
      clearTimeout(debouncedSearchRef.current);
    }

    setIsSearching(true);
    debouncedSearchRef.current = setTimeout(() => {
      if (searchTerm.trim()) {
        // Add to search history
        const newHistory = [searchTerm, ...searchHistory.filter(h => h !== searchTerm)].slice(0, 10);
        setSearchHistory(newHistory);
        try {
          localStorage.setItem('attendance-search-history', JSON.stringify(newHistory));
        } catch (error) {
          console.error('Error saving search history:', error);
        }
      }
      
      onSearch(searchTerm);
      setIsSearching(false);
    }, debounceDelay);
  }, [onSearch, searchHistory, debounceDelay]);

  // Handle search input change
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchInput(value);
    debouncedSearch(value);
    
    if (showHistory && searchHistory.length > 0 && value.length > 0) {
      setShowHistoryDropdown(true);
    } else {
      setShowHistoryDropdown(false);
    }
  };

  // Handle search submit
  const handleSubmit = (e) => {
    e.preventDefault();
    if (debouncedSearchRef.current) {
      clearTimeout(debouncedSearchRef.current);
    }
    debouncedSearch(searchInput);
    setShowHistoryDropdown(false);
  };

  // Clear search
  const handleClear = () => {
    setSearchInput('');
    setSearchHistory([]);
    setShowHistoryDropdown(false);
    onSearch('');
    try {
      localStorage.removeItem('attendance-search-history');
    } catch (error) {
      console.error('Error clearing search history:', error);
    }
  };

  // Handle filter change
  const handleFilterChange = (filterName, value) => {
    const newFilters = { ...filters, [filterName]: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  // Handle history item click
  const handleHistoryClick = (term) => {
    setSearchInput(term);
    onSearch(term);
    setShowHistoryDropdown(false);
    inputRef.current?.focus();
  };

  // Focus input when component mounts
  useEffect(() => {
    if (inputRef.current && !disabled) {
      inputRef.current.focus();
    }
  }, [disabled]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debouncedSearchRef.current) {
        clearTimeout(debouncedSearchRef.current);
      }
    };
  }, []);

  // Close history when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (historyRef.current && !historyRef.current.contains(event.target) && 
          !inputRef.current.contains(event.target)) {
        setShowHistoryDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Search Input */}
      <form onSubmit={handleSubmit} className="relative">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            {isSearching ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            ) : (
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            )}
          </div>
          <input
            ref={inputRef}
            type="text"
            value={searchInput}
            onChange={handleSearchChange}
            onFocus={() => showHistory && searchHistory.length > 0 && setShowHistoryDropdown(true)}
            placeholder={placeholder}
            disabled={disabled}
            className={`block w-full pl-10 pr-12 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm disabled:bg-gray-100 disabled:cursor-not-allowed ${
              isSearching ? 'border-blue-500' : ''
            }`}
          />
          {searchInput && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute inset-y-0 right-0 pr-3 flex items-center"
            >
              <XMarkIcon className="h-5 w-5 text-gray-400 hover:text-gray-600" />
            </button>
          )}
        </div>

        {/* Search History Dropdown */}
        {showHistory && searchHistory.length > 0 && showHistoryDropdown && (
          <div
            ref={historyRef}
            className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm"
          >
            <div className="px-3 py-2 text-xs font-medium text-gray-500 border-b border-gray-200">
              <ClockIcon className="h-4 w-4 inline mr-1" />
              Recent Searches
            </div>
            {searchHistory.map((term, index) => (
              <button
                key={index}
                type="button"
                onClick={() => handleHistoryClick(term)}
                className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
              >
                <MagnifyingGlassIcon className="h-4 w-4 inline mr-2 text-gray-400" />
                {term}
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Filters Section */}
      {showFilters && (
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          {/* Quick Filters */}
          <div className="flex flex-wrap gap-2 flex-1">
            <select
              value={filters.department || 'all'}
              onChange={(e) => handleFilterChange('department', e.target.value)}
              disabled={disabled}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            >
              {filterOptions.departments.map(dept => (
                <option key={dept} value={dept}>
                  {dept === 'all' ? 'All Departments' : dept.charAt(0).toUpperCase() + dept.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={filters.status || 'all'}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              disabled={disabled}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            >
              {filterOptions.statuses.map(status => (
                <option key={status} value={status}>
                  {status === 'all' ? 'All Status' : status.replace('_', ' ').toUpperCase()}
                </option>
              ))}
            </select>

            <select
              value={filters.dateRange || 'all'}
              onChange={(e) => handleFilterChange('dateRange', e.target.value)}
              disabled={disabled}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            >
              {filterOptions.dateRanges.map(range => (
                <option key={range} value={range}>
                  {range === 'all' ? 'All Time' : 
                   range === 'today' ? 'Today' :
                   range === 'week' ? 'This Week' :
                   range === 'month' ? 'This Month' : 'Custom Range'}
                </option>
              ))}
            </select>
          </div>

          {/* Advanced Filters Toggle */}
          <button
            type="button"
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className={`inline-flex items-center px-3 py-1.5 border rounded-md text-sm font-medium transition-colors ${
              activeFiltersCount > 0
                ? 'border-blue-500 text-blue-700 bg-blue-50'
                : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
            }`}
          >
            <FunnelIcon className="h-4 w-4 mr-1" />
            Filters
            {activeFiltersCount > 0 && (
              <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Advanced Filters Panel */}
      {showAdvancedFilters && (
        <div className="bg-gray-50 border border-gray-200 rounded-md p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Custom Date Range */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate || ''}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                disabled={disabled}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate || ''}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                disabled={disabled}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>

            {/* Additional filter options can be added here */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Min Hours
              </label>
              <input
                type="number"
                value={filters.minHours || ''}
                onChange={(e) => handleFilterChange('minHours', e.target.value)}
                disabled={disabled}
                placeholder="0"
                min="0"
                max="24"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Max Hours
              </label>
              <input
                type="number"
                value={filters.maxHours || ''}
                onChange={(e) => handleFilterChange('maxHours', e.target.value)}
                disabled={disabled}
                placeholder="24"
                min="0"
                max="24"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>
          </div>

          {/* Clear Filters Button */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const clearedFilters = {};
                setFilters(clearedFilters);
                onFilterChange(clearedFilters);
              }}
              disabled={disabled}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-100"
            >
              Clear All Filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedSearch;
