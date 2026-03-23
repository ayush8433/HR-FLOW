import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearch } from '../contexts/SearchContext';

// Custom hook for unified search functionality
const useUnifiedSearch = ({
  apiFunction,
  initialFilters = {},
  autoSearch = true,
  debounceDelay = 500,
  enableHistory = true,
  enableCaching = true
}) => {
  const {
    searchTerm,
    filters,
    isSearching,
    searchResults,
    searchError,
    setSearchTerm,
    setFilters,
    setSearching,
    setSearchResults,
    setSearchError,
    addToHistory,
    performSearch
  } = useSearch();

  const [localResults, setLocalResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [cache, setCache] = useState(new Map());
  
  const abortControllerRef = useRef(null);
  const debouncedSearchRef = useRef(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (debouncedSearchRef.current) {
        clearTimeout(debouncedSearchRef.current);
      }
    };
  }, []);

  // Generate cache key
  const generateCacheKey = useCallback((term, filts) => {
    return JSON.stringify({ term, filts });
  }, []);

  // Check cache for existing results
  const getCachedResults = useCallback((term, filts) => {
    if (!enableCaching) return null;
    const key = generateCacheKey(term, filts);
    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < 300000) { // 5 minutes cache
      return cached.data;
    }
    return null;
  }, [cache, enableCaching, generateCacheKey]);

  // Store results in cache
  const setCachedResults = useCallback((term, filts, data) => {
    if (!enableCaching) return;
    const key = generateCacheKey(term, filts);
    setCache(prev => new Map(prev).set(key, {
      data,
      timestamp: Date.now()
    }));
  }, [enableCaching, generateCacheKey]);

  // Perform actual search
  const executeSearch = useCallback(async (term, filts) => {
    // Check cache first
    const cachedResults = getCachedResults(term, filts);
    if (cachedResults) {
      setLocalResults(cachedResults);
      setSearchResults(cachedResults);
      return cachedResults;
    }

    // Cancel previous request if still pending
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller
    abortControllerRef.current = new AbortController();

    try {
      setLoading(true);
      setError(null);
      setSearching(true);

      const params = {
        search: term,
        ...filts
      };

      // Remove empty values
      Object.keys(params).forEach(key => {
        if (!params[key] || params[key] === 'all') {
          delete params[key];
        }
      });

      const response = await apiFunction(params, {
        signal: abortControllerRef.current.signal
      });

      const results = response.data || response;

      // Cache the results
      setCachedResults(term, filts, results);
      
      // Update state
      setLocalResults(results);
      setSearchResults(results);
      setError(null);

      return results;
    } catch (err) {
      if (err.name !== 'AbortError') {
        const errorMessage = err.response?.data?.message || err.message || 'Search failed';
        setError(errorMessage);
        setSearchError(errorMessage);
        console.error('Search error:', err);
      }
      throw err;
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, [apiFunction, getCachedResults, setCachedResults, setLocalResults, setSearchResults, setError, setSearchError, setSearching, setLoading]);

  // Debounced search function
  const debouncedSearch = useCallback((term, filts) => {
    if (debouncedSearchRef.current) {
      clearTimeout(debouncedSearchRef.current);
    }

    debouncedSearchRef.current = setTimeout(() => {
      executeSearch(term, filts);
    }, debounceDelay);
  }, [executeSearch, debounceDelay]);

  // Handle search input change
  const handleSearchChange = useCallback((term) => {
    setSearchTerm(term);
    
    if (autoSearch) {
      debouncedSearch(term, filters);
      
      // Add to history if term is not empty
      if (enableHistory && term && term.trim()) {
        addToHistory(term.trim());
      }
    }
  }, [setSearchTerm, autoSearch, debouncedSearch, filters, enableHistory, addToHistory]);

  // Handle filter change
  const handleFilterChange = useCallback((newFilters) => {
    const updatedFilters = { ...filters, ...newFilters };
    setFilters(updatedFilters);
    
    if (autoSearch) {
      debouncedSearch(searchTerm, updatedFilters);
    }
  }, [setFilters, filters, searchTerm, autoSearch, debouncedSearch]);

  // Manual search trigger
  const triggerSearch = useCallback(async () => {
    if (debouncedSearchRef.current) {
      clearTimeout(debouncedSearchRef.current);
    }
    return await executeSearch(searchTerm, filters);
  }, [executeSearch, searchTerm, filters]);

  // Clear search
  const clearSearch = useCallback(() => {
    setSearchTerm('');
    setLocalResults(null);
    setSearchResults(null);
    setError(null);
    setSearchError(null);
    
    if (debouncedSearchRef.current) {
      clearTimeout(debouncedSearchRef.current);
    }
  }, [setSearchTerm, setLocalResults, setSearchResults, setError, setSearchError]);

  // Reset filters
  const resetFilters = useCallback(() => {
    const defaultFilters = {
      department: 'all',
      status: 'all',
      dateRange: 'all',
      startDate: '',
      endDate: '',
      minHours: '',
      maxHours: '',
      ...initialFilters
    };
    
    setFilters(defaultFilters);
    
    if (autoSearch) {
      debouncedSearch(searchTerm, defaultFilters);
    }
  }, [setFilters, autoSearch, debouncedSearch, searchTerm, initialFilters]);

  // Get search statistics
  const getSearchStats = useCallback(() => {
    if (!localResults) return null;
    
    // Handle different response formats
    let data = localResults;
    if (localResults.data) {
      data = localResults.data;
    }
    
    // If it's an array, get length
    if (Array.isArray(data)) {
      return {
        total: data.length,
        hasResults: data.length > 0
      };
    }
    
    // If it's an object with total property
    if (data.total !== undefined) {
      return {
        total: data.total,
        hasResults: data.total > 0
      };
    }
    
    // If it's an object with attendances array
    if (data.attendances && Array.isArray(data.attendances)) {
      return {
        total: data.attendances.length,
        hasResults: data.attendances.length > 0
      };
    }
    
    return {
      total: 0,
      hasResults: false
    };
  }, [localResults]);

  // Export search results
  const exportResults = useCallback((format = 'json') => {
    if (!localResults) return null;
    
    const dataStr = format === 'json' 
      ? JSON.stringify(localResults, null, 2)
      : JSON.stringify(localResults); // For CSV, would need more complex logic
    
    const dataBlob = new Blob([dataStr], { 
      type: format === 'json' ? 'application/json' : 'text/csv' 
    });
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `search-results-${Date.now()}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [localResults]);

  // Auto-search on initial load if needed
  useEffect(() => {
    if (autoSearch && (searchTerm || Object.values(filters).some(v => v && v !== 'all'))) {
      debouncedSearch(searchTerm, filters);
    }
  }, []); // Only run once on mount

  return {
    // Search state
    searchTerm,
    filters,
    results: localResults,
    loading: loading || isSearching,
    error: error || searchError,
    
    // Search actions
    handleSearchChange,
    handleFilterChange,
    triggerSearch,
    clearSearch,
    resetFilters,
    
    // Utilities
    getSearchStats,
    exportResults,
    
    // Cache management
    clearCache: () => setCache(new Map()),
    
    // Raw context values if needed
    contextResults: searchResults
  };
};

export default useUnifiedSearch;
