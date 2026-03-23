import React from 'react';

const TestComponent = () => {
  return (
    <div style={{ backgroundColor: 'blue', color: 'white', padding: '20px', margin: '20px' }}>
      <h1>TEST COMPONENT IS WORKING!</h1>
      <p>If you can see this, the routing and layout are working.</p>
      <p>Current time: {new Date().toLocaleTimeString()}</p>
    </div>
  );
};

export default TestComponent;
