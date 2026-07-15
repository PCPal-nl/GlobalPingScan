'use client';

import React, { useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Line,
  Marker,
} from 'react-simple-maps';

const geoUrl = '/features.json';

// Zutphen Probe coordinates
const zutphenCoords: [number, number] = [6.2119711803303845, 52.14110724552268];

interface Hop {
  ip: string;
  rtt: number;
  lat?: number;
  lon?: number;
  city?: string;
  country?: string;
}

interface TracerouteResultsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  results: Record<string, any>;
}

export default function TracerouteResults({ results }: TracerouteResultsProps) {
  const [tooltipContent, setTooltipContent] = useState('');
  const [activeTab, setActiveTab] = useState<'map' | 'terminal'>('map');

  if (!results.success) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
        <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-gray-900">
          ❌ Traceroute Error
        </h3>
        <p className="text-gray-600">
          Geen of onvolledige resultaten gevonden voor {results.target}.
        </p>
      </div>
    );
  }

  const hops: Hop[] = results.hops || [];
  const coordsList: Array<[number, number]> = [];

  // Always start at Zutphen
  coordsList.push(zutphenCoords);

  // Add all other valid hops
  hops.forEach(hop => {
    if (hop.lat && hop.lon) {
      coordsList.push([hop.lon, hop.lat]);
    }
  });

  // Calculate bounding box for dynamic zoom
  let minLon = zutphenCoords[0];
  let maxLon = zutphenCoords[0];
  let minLat = zutphenCoords[1];
  let maxLat = zutphenCoords[1];

  coordsList.forEach(([lon, lat]) => {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  });

  // Add padding
  const lonDiff = Math.max(maxLon - minLon, 5); // Minimum spread of 5 degrees
  const latDiff = Math.max(maxLat - minLat, 5);

  const centerLon = (minLon + maxLon) / 2;
  const centerLat = (minLat + maxLat) / 2;

  // Approximate scale based on bounding box
  // Base scale 160 shows full world (approx 360 degrees lon)
  // We want to scale up as the view gets smaller, but keep it reasonable
  const scale = Math.min(Math.max(160 * (180 / Math.max(lonDiff, latDiff)), 160), 2000);

  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm mb-8">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-4">
        <h3 className="text-xl font-bold flex items-center gap-2 text-gray-900">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          Traceroute ({results.target})
        </h3>

        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('map')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'map'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            📍 Routekaart
          </button>
          <button
            onClick={() => setActiveTab('terminal')}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors ${
              activeTab === 'terminal'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            🖥️ Terminal
          </button>
        </div>
      </div>

      {activeTab === 'map' ? (
        <>
          <div className="flex justify-end mb-2 h-6">
            {tooltipContent && (
              <div className="bg-white text-gray-800 text-xs px-2 py-1 rounded-md shadow-md border border-gray-200 font-mono inline-block">
                {tooltipContent}
              </div>
            )}
          </div>
          <div className="w-full bg-gray-50 rounded-xl overflow-hidden relative shadow-inner border border-gray-200 aspect-[2/1]">
        <ComposableMap
          projectionConfig={{
            scale: scale,
            center: [centerLon, centerLat]
          }}
          className="w-full h-full"
        >
          <Geographies geography={geoUrl}>
            {({ geographies }) =>
              geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  fill="#e5e7eb" // gray-200
                  stroke="#d1d5db" // gray-300
                  strokeWidth={0.5}
                  style={{
                    default: { outline: "none" },
                    hover: { fill: "#d1d5db", outline: "none" },
                    pressed: { outline: "none" },
                  }}
                />
              ))
            }
          </Geographies>

          {/* Draw connecting lines between consecutive hops */}
          {coordsList.length > 1 && (
             <g>
                {coordsList.slice(0, -1).map((startCoord, index) => {
                  const endCoord = coordsList[index + 1];
                  return (
                    <Line
                      key={`line-${index}`}
                      from={startCoord}
                      to={endCoord}
                      stroke="var(--accent)" // using accent variable for blue line
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeDasharray="4 4"
                      className="animate-dash"
                    />
                  );
                })}
             </g>
          )}

          {/* Draw Marker for Zutphen Start */}
          <Marker coordinates={zutphenCoords}>
            <circle
              r={4}
              fill="#10b981" // emerald-500
              stroke="#fff"
              strokeWidth={1}
              onMouseEnter={() => setTooltipContent(`Zutphen, Netherlands (Probe)`)}
              onMouseLeave={() => setTooltipContent('')}
              style={{ cursor: "pointer" }}
            />
          </Marker>

          {/* Draw Markers for all hops */}
          {hops.map((hop, index) => {
            if (!hop.lat || !hop.lon) return null;
            return (
              <Marker key={`marker-${index}`} coordinates={[hop.lon, hop.lat]}>
                <circle
                  r={4}
                  fill="#f43f5e" // rose-500
                  stroke="#fff"
                  strokeWidth={1}
                  onMouseEnter={() => {
                     const loc = [hop.city, hop.country].filter(Boolean).join(', ');
                     setTooltipContent(`Hop ${index + 1}: ${hop.ip} - ${loc || 'Unknown'} (${hop.rtt}ms)`);
                  }}
                  onMouseLeave={() => setTooltipContent('')}
                  style={{ cursor: "pointer", transition: "all 0.3s" }}
                  className="hover:r-[6px]"
                />
              </Marker>
            );
          })}
        </ComposableMap>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
        <h4 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">Route Details (Hops)</h4>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
          {hops.map((hop, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-sm border border-gray-200">
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs text-gray-600 font-bold font-mono">
                  {i + 1}
                </span>
                <div>
                  <div className="font-mono font-medium text-gray-800">{hop.ip}</div>
                  <div className="text-xs text-gray-500">
                    {[hop.city, hop.country].filter(Boolean).join(', ') || 'Locatie onbekend'}
                  </div>
                </div>
              </div>
              <div className="font-mono text-green-700 font-bold bg-green-100 px-2 py-1 rounded">
                {hop.rtt} ms
              </div>
            </div>
          ))}
          {hops.length === 0 && (
             <div className="text-gray-500 text-sm text-center py-4">
                Geen bruikbare hops gevonden in deze traceroute.
             </div>
          )}
            </div>
          </div>
        </>
      ) : (
        <div className="w-full bg-slate-950 rounded-xl p-4 shadow-inner border border-slate-800 overflow-x-auto">
          <pre className="font-mono text-emerald-400 text-sm leading-relaxed">
            {results.rawOutput || 'Geen terminal output beschikbaar.'}
          </pre>
        </div>
      )}

      <style jsx global>{`
        .animate-dash {
          animation: dash 10s linear infinite;
        }
        @keyframes dash {
          to {
            stroke-dashoffset: -100;
          }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(243, 244, 246, 0.5);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(209, 213, 219, 0.8);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(156, 163, 175, 1);
        }
      `}</style>
    </div>
  );
}
