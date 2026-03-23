import React from 'react';
import EmployeeList from '../components/EmployeeList';

const Employees = () => {
  console.log('Employees page: Rendering');
  
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Employee Management</h1>
        <p className="mt-2 text-gray-600">Manage and view all employee information</p>
      </div>
      
      <EmployeeList />
    </div>
  );
};

export default Employees;
