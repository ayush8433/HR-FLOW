import React from 'react';
import { Outlet } from 'react-router-dom';
import Layout from './Layout';

const LayoutWrapper = () => {
  const [key, setKey] = React.useState(0);

  // Force re-render when authentication state changes
  React.useEffect(() => {
    const handleStorageChange = () => {
      setKey(prev => prev + 1);
    };

    // Listen for storage changes (token changes)
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  return <Layout key={key} />;
};

export default LayoutWrapper;
