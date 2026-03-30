import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { authAPI, setAuthErrorHandler } from '../services/api';

const AuthContext = createContext();

const initialState = {
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: false, // Don't assume authenticated based on token alone
  isLoading: true,
  isInitialized: false, // Add initialization flag
  error: null,
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'LOGIN_START':
      return {
        ...state,
        isLoading: true,
        error: null,
      };
    case 'LOGIN_SUCCESS':
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    case 'LOGIN_FAILURE':
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload,
      };
    case 'LOGOUT':
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      };
    case 'SET_USER':
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false,
      };
    case 'AUTH_ERROR':
      return {
        ...state,
        error: action.payload,
        isLoading: false,
      };
    case 'CLEAR_ERROR':
      return {
        ...state,
        error: null,
      };
    case 'INIT_COMPLETE':
      return {
        ...state,
        isInitialized: true,
        isLoading: false,
      };
    default:
      return state;
  }
};

export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const [forceUpdate, setForceUpdate] = React.useState(0);

  const validateAndNormalizeUser = (userData) => {
    if (!userData) {
      console.warn('AuthContext: No user data provided, creating fallback user');
      return {
        _id: 'unknown',
        email: 'user@hrflow.com',
        role: 'employee',
        profile: {
          firstName: 'User',
          lastName: 'Name',
          phone: ''
        }
      };
    }

    // Create a normalized user object with all required fields
    const normalizedUser = {
      _id: userData._id || userData.id || 'unknown',
      email: userData.email || 'user@hrflow.com',
      role: userData.role || 'employee',
      profile: {
        firstName: userData.profile?.firstName || userData.firstName || 'User',
        lastName: userData.profile?.lastName || userData.lastName || 'Name',
        phone: userData.profile?.phone || userData.phone || ''
      }
    };

    // Log if we had to fallback on any values
    const missingFields = [];
    if (!userData._id && !userData.id) missingFields.push('id');
    if (!userData.email) missingFields.push('email');
    if (!userData.role) missingFields.push('role');
    if (!userData.profile?.firstName && !userData.firstName) missingFields.push('firstName');
    if (!userData.profile?.lastName && !userData.lastName) missingFields.push('lastName');

    if (missingFields.length > 0) {
      console.warn('AuthContext: Missing user fields, using defaults:', missingFields);
      console.log('AuthContext: Original user data:', userData);
      console.log('AuthContext: Normalized user data:', normalizedUser);
    }

    return normalizedUser;
  };

  // Function to force re-render of all consuming components
  const triggerForceUpdate = React.useCallback(() => {
    if (process.env.REACT_APP_DEBUG_API === 'true') {
      console.log('AuthContext: Triggering force update');
    }
    setForceUpdate(prev => prev + 1);
  }, []);

  const handleAuthError = () => {
    if (process.env.REACT_APP_DEBUG_API === 'true') {
      console.log('AuthContext: Handling authentication error');
    }
    localStorage.removeItem('token');
    dispatch({ type: 'LOGOUT' });
  };

  const fetchUserProfile = async (userId) => {
    try {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Fetching full user profile for', userId);
      }
      const response = await authAPI.getProfile();
      if (response.data?.user) {
        const validatedUser = validateAndNormalizeUser(response.data.user);
        dispatch({
          type: 'SET_USER',
          payload: validatedUser,
        });
        if (process.env.REACT_APP_DEBUG_API === 'true') {
          console.log('AuthContext: Full user profile loaded', validatedUser);
        }
      }
    } catch (error) {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Could not fetch profile, using basic user info');
      }
      // Don't fail authentication, just keep basic user info
    }
  };

  useEffect(() => {
    // Set up the auth error handler for the API interceptor
    setAuthErrorHandler(handleAuthError);

    const initAuth = async () => {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Starting auth initialization');
      }
      const token = localStorage.getItem('token');
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Token found in localStorage:', !!token);
      }
      
      // Check if authentication should be bypassed (development mode)
      const bypassAuth = process.env.REACT_APP_BYPASS_AUTH === 'true';
      
      if (bypassAuth && !token) {
        if (process.env.REACT_APP_DEBUG_API === 'true') {
          console.log('AuthContext: Bypassing authentication in development mode');
        }
        // Create a mock user for development and persist it
        const mockUser = validateAndNormalizeUser({
          _id: 'dev-user',
          email: 'dev@hrflow.com',
          role: 'admin',
          profile: {
            firstName: 'Development',
            lastName: 'User',
            phone: '+1234567890'
          }
        });
        const devToken = 'dev-token';
        
        // Persist the development token
        localStorage.setItem('token', devToken);
        
        dispatch({
          type: 'LOGIN_SUCCESS',
          payload: { user: mockUser, token: devToken },
        });
        dispatch({ type: 'INIT_COMPLETE' });
        return;
      }
      
      if (token) {
        // Special handling for development token
        if (token === 'dev-token') {
          if (process.env.REACT_APP_DEBUG_API === 'true') {
            console.log('AuthContext: Development token found, creating mock user');
          }
          const mockUser = validateAndNormalizeUser({
            _id: 'dev-user',
            email: 'dev@hrflow.com',
            role: 'admin',
            profile: {
              firstName: 'Development',
              lastName: 'User',
              phone: '+1234567890'
            }
          });
          
          dispatch({
            type: 'SET_USER',
            payload: mockUser,
          });
          dispatch({ type: 'INIT_COMPLETE' });
          return;
        }
        
        // For production tokens, trust them until they actually fail
        // Don't validate on page refresh - let API calls handle expired tokens naturally
        if (process.env.REACT_APP_DEBUG_API === 'true') {
          console.log('AuthContext: Valid token found, trusting until API call fails');
        }
        
        // Try to decode token to get basic user info without API call
        try {
          const decoded = JSON.parse(atob(token.split('.')[1] || '{}'));
          if (decoded.id) {
            // Set basic user state, will fetch full profile when needed
            const basicUser = validateAndNormalizeUser({ 
              _id: decoded.id, 
              email: decoded.email,
              role: decoded.role,
              firstName: decoded.firstName,
              lastName: decoded.lastName,
              phone: decoded.phone
            });
            
            dispatch({
              type: 'LOGIN_SUCCESS',
              payload: { 
                user: basicUser, 
                token 
              },
            });
            
            // Fetch full profile in background
            fetchUserProfile(decoded.id);
          }
        } catch (error) {
          if (process.env.REACT_APP_DEBUG_API === 'true') {
            console.log('AuthContext: Could not decode token, using basic user');
          }
          dispatch({
            type: 'LOGIN_SUCCESS',
            payload: { 
              user: validateAndNormalizeUser(null), 
              token 
            },
          });
        }
        
        dispatch({ type: 'INIT_COMPLETE' });
        return;
      } else {
        if (process.env.REACT_APP_DEBUG_API === 'true') {
          console.log('AuthContext: No token found, setting login failure');
        }
        dispatch({ type: 'LOGIN_FAILURE', payload: null });
      }
      
      // Mark initialization as complete
      dispatch({ type: 'INIT_COMPLETE' });
    };

    initAuth();
  }, []);

  const login = async (credentials) => {
    try {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Starting login', credentials);
      }
      dispatch({ type: 'LOGIN_START' });
      const response = await authAPI.login(credentials);
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: API response', response.data);
      }
      
      // Validate and normalize user data
      const user = validateAndNormalizeUser(response.data?.user);
      const token = response.data?.token;
      
      if (!token) {
        throw new Error('No token received from server');
      }
      
      localStorage.setItem('token', token);
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Token saved to localStorage');
      }
      
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: { user, token },
      });
      
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Login successful', { user: user.profile.firstName, role: user.role });
      }
      
      // Force update after successful login
      triggerForceUpdate();
      
      return { success: true };
    } catch (error) {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.error('AuthContext: Login error', error);
        console.error('AuthContext: Error response', error.response?.data);
      }
      const errorMessage = error.response?.data?.message || error.message || 'Login failed';
      dispatch({
        type: 'LOGIN_FAILURE',
        payload: errorMessage,
      });
      return { success: false, error: errorMessage };
    }
  };

  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.error('Logout error:', error);
      }
    } finally {
      localStorage.removeItem('token');
      dispatch({ type: 'LOGOUT' });
      if (process.env.REACT_APP_DEBUG_API === 'true') {
        console.log('AuthContext: Logout successful');
      }
      
      // Force update after logout
      triggerForceUpdate();
    }
  };

  const clearError = () => {
    dispatch({ type: 'CLEAR_ERROR' });
  };

  const value = {
    ...state,
    login,
    logout,
    clearError,
    handleAuthError,
    forceUpdate,
    triggerForceUpdate,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
