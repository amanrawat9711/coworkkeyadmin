import React from 'react';
import { motion } from 'framer-motion';
import { Tooltip } from 'react-tooltip';

const StatsCards = ({ stats, isLoading }) => {
  const cards = [
    {
      title: 'Total Incidents',
      value: stats.totalIncidents,
      change: '+12%',
      icon: '🚨',
      color: 'bg-gradient-to-br from-red-500 to-orange-500',
      tooltip: 'Total incidents reported this month'
    },
    {
      title: 'Open Incidents',
      value: stats.openIncidents,
      change: '+5%',
      icon: '⚠️',
      color: 'bg-gradient-to-br from-yellow-500 to-amber-500',
      tooltip: 'Currently open incidents'
    },
    {
      title: 'In Progress',
      value: stats.inProgressIncidents,
      change: '+8%',
      icon: '🔄',
      color: 'bg-gradient-to-br from-blue-500 to-indigo-500',
      tooltip: 'Incidents currently being worked on'
    },
    {
      title: 'Resolved',
      value: stats.resolvedIncidents,
      change: '+15%',
      icon: '✅',
      color: 'bg-gradient-to-br from-green-500 to-teal-500',
      tooltip: 'Incidents resolved this month'
    },
    {
      title: 'Critical',
      value: stats.criticalIncidents,
      change: '+3%',
      icon: '🔥',
      color: 'bg-gradient-to-br from-purple-600 to-pink-600',
      tooltip: 'Critical priority incidents'
    },
    {
      title: 'Avg. Resolution',
      value: `${stats.avgResolutionTime} hrs`,
      change: '-2%',
      icon: '⏱️',
      color: 'bg-gradient-to-br from-cyan-500 to-blue-500',
      tooltip: 'Average time to resolve incidents'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {cards.map((card, index) => (
        <motion.div
          key={index}
          className={`${card.color} rounded-xl p-4 shadow-lg text-white relative overflow-hidden`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.1 }}
          whileHover={{ y: -5, scale: 1.03 }}
          data-tooltip-id={`stats-tooltip-${index}`}
          data-tooltip-content={card.tooltip}
        >
          {isLoading ? (
            <div className="animate-pulse space-y-2">
              <div className="h-6 w-3/4 bg-white/30 rounded"></div>
              <div className="h-8 w-1/2 bg-white/30 rounded"></div>
            </div>
          ) : (
            <>
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-sm font-medium opacity-80">{card.title}</p>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <span className="text-3xl">{card.icon}</span>
              </div>
              <div className="mt-4 flex items-center">
                <span className="text-xs bg-white/20 px-2 py-1 rounded-full">
                  {card.change} from last week
                </span>
              </div>
              <motion.div
                className="absolute -bottom-4 -right-4 w-16 h-16 rounded-full bg-white/10"
                animate={{
                  scale: [1, 1.2, 1],
                  opacity: [0.1, 0.2, 0.1]
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              />
            </>
          )}
          <Tooltip id={`stats-tooltip-${index}`} />
        </motion.div>
      ))}
    </div>
  );
};

export default StatsCards;