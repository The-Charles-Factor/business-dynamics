import React from 'react';

const StatsCard = ({ 
  title, 
  value, 
  subtitle, 
  trend, 
  icon, 
  color = 'blue',
  className = "",
  loading = false
}) => {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200 text-blue-600',
    green: 'bg-green-50 border-green-200 text-green-600',
    red: 'bg-red-50 border-red-200 text-red-600',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-600',
    purple: 'bg-purple-50 border-purple-200 text-purple-600',
    orange: 'bg-orange-50 border-orange-200 text-orange-600'
  };

  const trendColors = {
    up: 'text-green-600',
    down: 'text-red-600',
    neutral: 'text-gray-600'
  };

  // Loading state
  if (loading) {
    return (
      <div className={`bg-white rounded-lg border p-6 ${className} animate-pulse`}>
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="h-4 bg-gray-200 rounded w-1/3 mb-3"></div>
            <div className="h-8 bg-gray-200 rounded w-2/3 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
          <div className="h-12 w-12 bg-gray-200 rounded-full"></div>
        </div>
      </div>
    );
  }

  // Helper to render content safely
  const renderContent = (content) => {
    if (React.isValidElement(content)) {
      return content; // Already a React element, render it directly
    }
    if (content === null || content === undefined) {
      return '—'; // Fallback for null/undefined
    }
    return String(content); // Convert to string for numbers, booleans, etc.
  };

  return (
    <div className={`bg-white rounded-lg border p-6 ${className}`}>
      <div className="flex items-center justify-between">
        {/* Left side */}
        <div className="flex-1">
          {/* Title */}
          <div className="text-sm font-medium text-gray-600">
            {renderContent(title)}
          </div>

          {/* Value - Can be string, number, OR React element */}
          <div className="text-2xl font-bold text-gray-900 mt-1">
            {renderContent(value)}
          </div>

          {/* Subtitle */}
          {subtitle !== undefined && subtitle !== null && (
            <div className="text-sm text-gray-500 mt-1">
              {renderContent(subtitle)}
            </div>
          )}

          {/* Trend */}
          {trend && trend.value && (
            <div className={`flex items-center mt-2 text-sm ${trendColors[trend.direction] || trendColors.neutral}`}>
              {renderContent(trend.value)}
              <span className="ml-1">
                {trend.direction === 'up' ? '↑' : 
                 trend.direction === 'down' ? '↓' : '–'}
              </span>
            </div>
          )}
        </div>

        {/* Right side: Icon */}
        {icon && (
          <div className={`p-3 rounded-full ${colorClasses[color]}`}>
            {icon} {/* icon is already a React element */}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatsCard;