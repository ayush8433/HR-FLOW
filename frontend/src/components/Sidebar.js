import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  HomeIcon,
  UsersIcon,
  ClockIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  ChartBarIcon,
  BriefcaseIcon,
  UserIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  XMarkIcon,
  Bars3Icon
} from '@heroicons/react/24/outline';

const navigation = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: HomeIcon,
    roles: ['admin', 'hr', 'manager', 'employee']
  },
  {
    name: 'Employees',
    href: '/employees',
    icon: UsersIcon,
    roles: ['admin', 'hr', 'manager']
  },
  {
    name: 'Attendance',
    href: '/attendance',
    icon: ClockIcon,
    roles: ['admin', 'hr', 'manager', 'employee']
  },
  {
    name: 'Leave Management',
    href: '/leave',
    icon: CalendarIcon,
    roles: ['admin', 'hr', 'manager', 'employee']
  },
  {
    name: 'Payroll',
    href: '/payroll',
    icon: CurrencyDollarIcon,
    roles: ['admin', 'hr']
  },
  // {
  //   name: 'Performance',
  //   href: '/performance',
  //   icon: ChartBarIcon,
  //   roles: ['admin', 'hr', 'manager']
  // },
  // {
  //   name: 'Recruitment',
  //   href: '/recruitment',
  //   icon: BriefcaseIcon,
  //   roles: ['admin', 'hr']
  // },
  {
    name: 'Profile',
    href: '/profile',
    icon: UserIcon,
    roles: ['admin', 'hr', 'manager', 'employee']
  }
];

const Sidebar = () => {
  const { user, isLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  console.log('Sidebar: Rendering', { 
    isLoading, 
    userId: user?._id, 
    userName: user?.profile?.firstName,
    userRole: user?.role
  });

  // Show loading state while authentication is loading
  if (isLoading) {
    return (
      <>
        {/* Mobile sidebar loading */}
        <div className="md:hidden fixed top-4 left-4 z-50">
          <div className="inline-flex items-center justify-center p-2 rounded-md bg-gray-100">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
          </div>
        </div>

        {/* Desktop sidebar loading */}
        <div className="hidden md:flex md:flex-shrink-0 lg:flex lg:flex-shrink-0">
          <div className="flex flex-col w-64 bg-white border-r border-gray-200">
            <div className="flex items-center flex-shrink-0 px-4 pt-5">
              <div className="h-8 w-24 bg-gray-200 rounded animate-pulse"></div>
            </div>
            <div className="flex-1 pt-5 pb-4 overflow-y-auto">
              <div className="space-y-2 px-2">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-8 bg-gray-100 rounded animate-pulse"></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  const filteredNavigation = navigation.filter(item =>
    item.roles.includes(user?.role)
  );

  console.log('Sidebar: Filtered navigation items', filteredNavigation.length);

  return (
    <>
      {/* Mobile sidebar */}
      <div className={`fixed inset-0 z-50 lg:hidden ${sidebarOpen ? 'block' : 'hidden'}`}>
        <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setSidebarOpen(false)} />
        <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white">
          <div className="absolute top-0 right-0 -mr-12 pt-2">
            <button
              type="button"
              className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
              onClick={() => setSidebarOpen(false)}
            >
              <XMarkIcon className="h-6 w-6 text-white" />
            </button>
          </div>
          <SidebarContent navigation={filteredNavigation} location={location} />
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-shrink-0 lg:flex lg:flex-shrink-0">
        <div className="flex flex-col w-64">
          <SidebarContent navigation={filteredNavigation} location={location} />
        </div>
      </div>

      {/* Mobile menu button */}
      <div className="md:hidden fixed top-4 left-4 z-50">
        <button
          type="button"
          className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500"
          onClick={() => setSidebarOpen(true)}
        >
          <Bars3Icon className="h-6 w-6" />
        </button>
      </div>
    </>
  );
};

const SidebarContent = ({ navigation, location }) => {
  const { user, isLoading } = useAuth();

  console.log('SidebarContent: Rendering', { 
    isLoading, 
    userId: user?._id, 
    userName: user?.profile?.firstName,
    userRole: user?.role
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white border-r border-gray-200">
      <div className="flex-1 flex flex-col pt-5 pb-4 overflow-y-auto">
        <div className="flex items-center flex-shrink-0 px-4">
          <h1 className="text-2xl font-bold text-primary-600">HRFlow</h1>
        </div>
        <nav className="mt-8 flex-1 px-2 space-y-1">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <NavLink
                key={item.name}
                to={item.href}
                className={`group flex items-center px-2 py-2 text-sm font-medium rounded-md transition-colors ${
                  isActive
                    ? 'bg-primary-100 text-primary-900'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <item.icon
                  className={`mr-3 flex-shrink-0 h-5 w-5 ${
                    isActive ? 'text-primary-500' : 'text-gray-400 group-hover:text-gray-500'
                  }`}
                />
                {item.name}
              </NavLink>
            );
          })}
        </nav>
      </div>
      <div className="flex-shrink-0 flex border-t border-gray-200 p-4">
        <div className="flex items-center">
          <div>
            <p className="text-sm font-medium text-gray-900">
              {user?.profile?.firstName ? `${user.profile.firstName} ${user.profile.lastName}` : 'Loading...'}
            </p>
            <p className="text-xs text-gray-500 capitalize">
              {user?.role || 'Loading...'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
