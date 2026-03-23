import React from 'react';

const badgeVariants = {
  default: "border-transparent bg-blue-500 text-white hover:bg-blue-600",
  secondary: "border-transparent bg-gray-100 text-gray-900 hover:bg-gray-200",
  destructive: "border-transparent bg-red-500 text-white hover:bg-red-600",
  outline: "text-gray-950 border-gray-200",
};

const Badge = React.forwardRef(({ className = '', variant = 'default', ...props }, ref) => (
  <div
    ref={ref}
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${badgeVariants[variant]} ${className}`}
    {...props}
  />
));
Badge.displayName = "Badge";

export { Badge, badgeVariants };
