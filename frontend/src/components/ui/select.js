import React, { useState, useRef, useEffect, createContext, useContext } from 'react';

const SelectContext = createContext();

const Select = ({ children, value, onValueChange, defaultValue }) => {
  const [internalValue, setInternalValue] = useState(defaultValue || '');
  const currentValue = value !== undefined ? value : internalValue;
  const [isOpen, setIsOpen] = useState(false);

  const handleValueChange = (newValue) => {
    console.log('=== SELECT VALUE CHANGE ===');
    console.log('New value:', newValue);
    console.log('Current value:', currentValue);
    console.log('onValueChange function:', typeof onValueChange);
    
    if (value === undefined) {
      setInternalValue(newValue);
    }
    
    if (onValueChange) {
      console.log('Calling onValueChange with:', newValue);
      onValueChange(newValue);
    } else {
      console.log('No onValueChange provided');
    }
    
    console.log('Closing dropdown');
    setIsOpen(false);
  };

  return (
    <SelectContext.Provider value={{ value: currentValue, onValueChange: handleValueChange, isOpen, setIsOpen }}>
      <div className="relative">
        {children}
      </div>
    </SelectContext.Provider>
  );
};

const SelectTrigger = ({ className = '', children, ...props }) => {
  const { isOpen, setIsOpen } = useContext(SelectContext);
  const triggerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (triggerRef.current && !triggerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, setIsOpen]);

  return (
    <button
      ref={triggerRef}
      type="button"
      className={`flex h-10 w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      onClick={() => setIsOpen(!isOpen)}
      {...props}
    >
      {children}
      <svg className="h-4 w-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </button>
  );
};

const SelectValue = ({ placeholder = '', ...props }) => {
  const { value } = useContext(SelectContext);
  
  return (
    <span {...props}>
      {value || <span className="text-gray-500">{placeholder}</span>}
    </span>
  );
};

const SelectContent = ({ className = '', children, ...props }) => {
  const { isOpen } = useContext(SelectContext);

  console.log('=== SELECT CONTENT RENDERING ===');
  console.log('Is Open:', isOpen);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className={`absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-auto rounded-md border border-gray-200 bg-white text-gray-950 shadow-lg ${className}`}
      style={{ zIndex: 9999 }}
      {...props}
    >
      {children}
    </div>
  );
};

const SelectItem = ({ value, className = '', children, ...props }) => {
  const { onValueChange } = useContext(SelectContext);

  const handleMouseDown = (e) => {
    console.log('=== SELECT ITEM MOUSEDOWN ===');
    console.log('Value:', value);
    console.log('Event:', e);
    console.log('onValueChange function:', typeof onValueChange);
    
    e.preventDefault();
    e.stopPropagation();
    
    if (onValueChange) {
      onValueChange(value);
    } else {
      console.error('onValueChange is not available!');
    }
  };

  const handleClick = (e) => {
    console.log('=== SELECT ITEM CLICK ===');
    console.log('Value:', value);
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className={`relative flex w-full cursor-pointer select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none hover:bg-gray-100 focus:bg-gray-100 ${className}`}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      {...props}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        {/* Add checkmark if needed */}
      </span>
      {children}
    </div>
  );
};

export { Select, SelectTrigger, SelectValue, SelectContent, SelectItem };
