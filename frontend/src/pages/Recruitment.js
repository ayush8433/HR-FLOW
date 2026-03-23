import React from 'react';

const Recruitment = () => {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Recruitment Management</h1>
        <p className="mt-2 text-gray-600">Manage job postings and applications</p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Job Postings</h2>
          <div className="text-center py-8">
            <p className="text-gray-500">Job postings will be listed here</p>
            <button className="btn-primary mt-4">Post New Job</button>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Applications</h2>
          <div className="text-center py-8">
            <p className="text-gray-500">Recent applications will be shown here</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Recruitment;
