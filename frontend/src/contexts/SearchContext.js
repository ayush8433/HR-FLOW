import React, { createContext, useContext, useReducer, useCallback } from 'react';

// Search state structure
const initialState = {
  searchTerm: '',
  filters: {
    department: 'all',
    status: 'all',
    dateRange: 'all',
    startDate: '',
    endDate: '',
    minHours: '',
    maxHours: ''
  },
  searchHistory: [],
  isSearching: false,
  lastSearchTime: null,
  searchResults: null,
  searchError: null
};

// Action types
const SEARCH_ACTIONS = {
  SET_SEARCH_TERM: 'SET_SEARCH_TERM',
  SET_FILTERS: 'SET_FILTERS',
  UPDATE_FILTER: 'UPDATE_FILTER',
  SET_SEARCHING: 'SET_SEARCHING',
  SET_SEARCH_RESULTS: 'SET_SEARCH_RESULTS',
  SET_SEARCH_ERROR: 'SET_SEARCH_ERROR',
  CLEAR_SEARCH: 'CLEAR_SEARCH',
  ADD_TO_HISTORY: 'ADD_TO_HISTORY',
  CLEAR_HISTORY: 'CLEAR_HISTORY'
};

// Reducer function
const searchReducer = (state, action) => {
  switch (action.type) {
    case SEARCH_ACTIONS.SET_SEARCH_TERM:
      return {
        ...state,
        searchTerm: action.payload,
        lastSearchTime: new Date().toISOString()
      };

    case SEARCH_ACTIONS.SET_FILTERS:
      return {
        ...state,
        filters: { ...state.filters, ...action.payload }
      };

    case SEARCH_ACTIONS.UPDATE_FILTER:
      return {
        ...state,
        filters: {
          ...state.filters,
          [action.payload.key]: action.payload.value
        }
      };

    case SEARCH_ACTIONS.SET_SEARCHING:
      return {
        ...state,
        isSearching: action.payload
      };

    case SEARCH_ACTIONS.SET_SEARCH_RESULTS:
      return {
        ...state,
        searchResults: action.payload,
        searchError: null,
        isSearching: false
      };

    case SEARCH_ACTIONS.SET_SEARCH_ERROR:
      return {
        ...state,
        searchError: action.payload,
        isSearching: false
      };

    case SEARCH_ACTIONS.CLEAR_SEARCH:
      return {
        ...initialState,
        searchHistory: state.searchHistory
      };

    case SEARCH_ACTIONS.ADD_TO_HISTORY:
      const newHistory = [action.payload, ...state.searchHistory.filter(h => h !== action.payload)].slice(0, 10);
      return {
        ...state,
        searchHistory: newHistory
      };

    case SEARCH_ACTIONS.CLEAR_HISTORY:
      return {
        ...state,
        searchHistory: []
      };

    default:
      return state;
  }
};

// Create context
const SearchContext = createContext();

// Provider component
export const SearchProvider = ({ children }) => {
  const [state, dispatch] = useReducer(searchReducer, initialState);

  // Actions
  const setSearchTerm = useCallback((term) => {
    dispatch({ type: SEARCH_ACTIONS.SET_SEARCH_TERM, payload: term });
  }, []);

  const setFilters = useCallback((filters) => {
    dispatch({ type: SEARCH_ACTIONS.SET_FILTERS, payload: filters });
  }, []);

  const updateFilter = useCallback((key, value) => {
    dispatch({ type: SEARCH_ACTIONS.UPDATE_FILTER, payload: { key, value } });
  }, []);

  const setSearching = useCallback((isSearching) => {
    dispatch({ type: SEARCH_ACTIONS.SET_SEARCHING, payload: isSearching });
  }, []);

  const setSearchResults = useCallback((results) => {
    dispatch({ type: SEARCH_ACTIONS.SET_SEARCH_RESULTS, payload: results });
  }, []);

  const setSearchError = useCallback((error) => {
    dispatch({ type: SEARCH_ACTIONS.SET_SEARCH_ERROR, payload: error });
  }, []);

  const clearSearch = useCallback(() => {
    dispatch({ type: SEARCH_ACTIONS.CLEAR_SEARCH });
  }, []);

  const addToHistory = useCallback((term) => {
    if (term && term.trim()) {
      dispatch({ type: SEARCH_ACTIONS.ADD_TO_HISTORY, payload: term.trim() });
    }
  }, []);

  const clearHistory = useCallback(() => {
    dispatch({ type: SEARCH_ACTIONS.CLEAR_HISTORY });
  }, []);

  // Combined search action
  const performSearch = useCallback(async (searchTerm, filters = state.filters) => {
    try {
      setSearching(true);
      setSearchError(null);
      setSearchTerm(searchTerm);
      
      // Add to history if search term is provided
      if (searchTerm && searchTerm.trim()) {
        addToHistory(searchTerm.trim());
      }

      // This would typically make an API call
      // For now, we'll just set the search state
      // The actual API call should be handled by the component using this context
      
      return {
        searchTerm,
        filters,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      setSearchError(error.message);
      throw error;
    }
  }, [state.filters, setSearchTerm, setSearching, setSearchError, addToHistory]);

  // Get active filters count
  const getActiveFiltersCount = useCallback(() => {
    let count = 0;
    if (state.filters.department && state.filters.department !== 'all') count++;
    if (state.filters.status && state.filters.status !== 'all') count++;
    if (state.filters.dateRange && state.filters.dateRange !== 'all') count++;
    if (state.filters.startDate) count++;
    if (state.filters.endDate) count++;
    if (state.filters.minHours) count++;
    if (state.filters.maxHours) count++;
    return count;
  }, [state.filters]);

  // Check if any search is active
  const hasActiveSearch = useCallback(() => {
    return !!(state.searchTerm || getActiveFiltersCount() > 0);
  }, [state.searchTerm, getActiveFiltersCount]);

  // Reset all filters
  const resetFilters = useCallback(() => {
    setFilters({
      department: 'all',
      status: 'all',
      dateRange: 'all',
      startDate: '',
      endDate: '',
      minHours: '',
      maxHours: ''
    });
  }, [setFilters]);

  const value = {
    // State
    ...state,
    
    // Actions
    setSearchTerm,
    setFilters,
    updateFilter,
    setSearching,
    setSearchResults,
    setSearchError,
    clearSearch,
    addToHistory,
    clearHistory,
    performSearch,
    
    // Utilities
    getActiveFiltersCount,
    hasActiveSearch,
    resetFilters
  };

  return (
    <SearchContext.Provider value={value}>
      {children}
    </SearchContext.Provider>
  );
};

// Hook to use search context
export const useSearch = () => {
  const context = useContext(SearchContext);
  if (!context) {
    throw new Error('useSearch must be used within a SearchProvider');
  }
  return context;
};

// Export actions for external use
export { SEARCH_ACTIONS };
