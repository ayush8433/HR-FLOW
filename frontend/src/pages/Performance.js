import React from 'react';

const Performance = () => {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Performance Management</h1>
        <p className="mt-2 text-gray-600">Track employee performance and reviews</p>
      </div>
      
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Performance Reviews</h2>
          <button className="btn-primary">
            Create Review
          </button>
        </div>
        
        <div className="text-center py-12">
          <p className="text-gray-500">Performance management interface will be implemented here</p>
          <p className="text-sm text-gray-400 mt-2">Features: Performance reviews, goal setting, feedback</p>
        </div>
      </div>
    </div>
  );
};

export default Performance;
