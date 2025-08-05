import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { getEnergyInsights } from './services/geminiService';
import { BRAND, SOCIAL_LINKS } from './constants';
import type { Device, EnergyDataPoint, Anomaly, Suggestion } from './types';

// Sub-components defined within App.tsx for conciseness

const Spinner: React.FC = () => (
    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
);

const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
    <div className={`bg-brand-surface p-4 sm:p-6 rounded-xl shadow-lg border border-secondary/50 ${className}`}>
        {children}
    </div>
);

const Header: React.FC = () => (
    <header className="bg-brand-surface p-4 flex justify-between items-center border-b border-secondary/50">
        <div className="flex items-center space-x-4">
            <img src={BRAND.logo.title} alt="HERE AND NOW AI Logo" className="h-10" />
            <h1 className="text-xl md:text-2xl font-bold text-brand-text">AI Energy Optimizer</h1>
        </div>
        <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm text-green-400">Live</span>
        </div>
    </header>
);

const Footer: React.FC = () => (
    <footer className="bg-brand-surface text-center p-4 mt-8 border-t border-secondary/50">
        <div className="flex justify-center space-x-6 mb-2">
            {SOCIAL_LINKS.map(({ name, Icon, url }) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="text-brand-text-secondary hover:text-primary transition-colors">
                    <Icon className="w-6 h-6" />
                </a>
            ))}
        </div>
        <p className="text-sm text-brand-text-secondary">
            Developed by Sakthi Kannan [ AI Products Engineering Team ]
        </p>
        <p className="text-xs text-brand-text-secondary/70 mt-1">
            &copy; {new Date().getFullYear()} {BRAND.organizationLongName}. All rights reserved.
        </p>
    </footer>
);

const StatCard: React.FC<{ title: string; value: string; icon: React.ReactNode }> = ({ title, value, icon }) => (
    <Card>
        <div className="flex items-center">
            <div className="p-3 rounded-full bg-secondary/50 text-primary">
                {icon}
            </div>
            <div className="ml-4">
                <p className="text-sm text-brand-text-secondary">{title}</p>
                <p className="text-xl font-bold text-brand-text">{value}</p>
            </div>
        </div>
    </Card>
);

const initialDevices: Device[] = [
    { id: 1, name: 'HVAC System', power: 3.5, isOn: true },
    { id: 2, name: 'Lighting - Zone A', power: 0.8, isOn: true },
    { id: 3, name: 'Server Rack 1', power: 1.2, isOn: true },
    { id: 4, name: 'Refrigeration Unit', power: 2.1, isOn: false },
];

export default function App() {
    const [devices, setDevices] = useState<Device[]>(initialDevices);
    const [energyData, setEnergyData] = useState<EnergyDataPoint[]>([]);
    const [predictions, setPredictions] = useState<EnergyDataPoint[]>([]);
    const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const generateDataPoint = useCallback((time: Date, isAnomaly: boolean = false): EnergyDataPoint => {
        const baseUsage = devices
            .filter(d => d.isOn)
            .reduce((sum, d) => sum + d.power, 0);

        const fluctuation = (Math.random() - 0.5) * 0.5;
        let usage = baseUsage + fluctuation;

        if (isAnomaly) {
            usage *= (1.5 + Math.random()); // Spike
        }
        
        return { time: time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), usage: parseFloat(usage.toFixed(2)) };
    }, [devices]);

    useEffect(() => {
        const initialData: EnergyDataPoint[] = [];
        const now = new Date();
        for (let i = 20; i > 0; i--) {
            const time = new Date(now.getTime() - i * 5 * 60000);
            initialData.push(generateDataPoint(time));
        }
        setEnergyData(initialData);
        setIsLoading(false);
    }, [generateDataPoint]);

    const fetchInsights = useCallback(async (currentData: EnergyDataPoint[]) => {
        if (!process.env.API_KEY) {
            console.error("API_KEY environment variable not set.");
            setSuggestions([{ text: "API Key not configured. Using mock data."}]);
            return;
        }
        setIsLoading(true);
        try {
            const insights = await getEnergyInsights(currentData);
            if(insights.forecast) {
                const now = new Date();
                const forecastData = insights.forecast.map((p, i) => ({
                    time: new Date(now.getTime() + (i + 1) * 60 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    usage: p.usage,
                }));
                setPredictions(forecastData);
            }
            if(insights.anomalies) setAnomalies(anomalies => [...insights.anomalies, ...anomalies].slice(-5));
            if(insights.suggestions) setSuggestions(insights.suggestions);

        } catch (error) {
            console.error("Error fetching AI insights:", error);
            setAnomalies(anomalies => [{text: "Could not fetch AI insights. Check console.", severity: 'high' as 'high'}, ...anomalies].slice(-5));
        } finally {
            setIsLoading(false);
            setLastUpdated(new Date());
        }
    }, []);

    useEffect(() => {
        const interval = setInterval(() => {
            setEnergyData(prevData => {
                const isAnomaly = Math.random() < 0.05; // 5% chance of anomaly
                const newData = [...prevData, generateDataPoint(new Date(), isAnomaly)].slice(-30);
                
                if (newData.length % 5 === 0) { // Fetch insights every 5 new data points
                    fetchInsights(newData);
                }
                return newData;
            });
        }, 5000); // New data point every 5 seconds

        return () => clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [generateDataPoint]); // fetchInsights is not added to avoid re-triggering on state update from inside it.

    const toggleDevice = (id: number) => {
        setDevices(devices.map(d => d.id === id ? { ...d, isOn: !d.isOn } : d));
    };

    const totalUsage = useMemo(() => {
        return devices.filter(d => d.isOn).reduce((acc, d) => acc + d.power, 0).toFixed(2);
    }, [devices]);
    
    const chartData = useMemo(() => {
        const combined = [...energyData.map(d => ({...d, type: 'actual' }))];
        if (predictions.length > 0) {
            const lastActual = combined[combined.length - 1];
            const firstPrediction = { time: lastActual.time, usage: lastActual.usage, prediction: lastActual.usage };
            
            const predictionPoints = predictions.map(p => ({ time: p.time, prediction: p.usage }));
            return [...combined.map(d => ({ ...d, prediction: null })), firstPrediction, ...predictionPoints];
        }
        return combined.map(d => ({ ...d, prediction: null }));
    }, [energyData, predictions]);

    const AnomalyIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>;
    const SuggestionIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>;
    const PowerIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>;
    const SavingsIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 13v-1m-4-6H7m10 0h-1M7.05 17.05l.707-.707M16.95 7.05l.707-.707m-9.9 9.9l-.707.707M17.657 6.343l-.707.707" /></svg>;

    return (
        <div className="min-h-screen bg-brand-bg text-brand-text font-sans">
            <Header />
            <main className="p-4 sm:p-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <StatCard title="Live Consumption" value={`${totalUsage} kWh`} icon={<PowerIcon />} />
                    <StatCard title="Est. Monthly Cost" value="$3,450" icon={<SavingsIcon />} />
                    <StatCard title="Anomalies Today" value={anomalies.filter(a => a.severity === 'high').length.toString()} icon={<AnomalyIcon />} />
                    <StatCard title="Efficiency Score" value="88%" icon={<SuggestionIcon />} />
                </div>

                {/* Main Content Area */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Chart and Devices */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card>
                             <div className="flex justify-between items-center mb-4">
                                <div>
                                    <h2 className="text-xl font-bold text-brand-text">Energy Consumption & Forecast</h2>
                                    <p className="text-sm text-brand-text-secondary">Last 30 data points</p>
                                </div>
                                {isLoading && <Spinner/>}
                            </div>
                            <ResponsiveContainer width="100%" height={300}>
                                <LineChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,223,0,0.2)" />
                                    <XAxis dataKey="time" stroke="#E0E0E0" tick={{ fill: '#E0E0E0', fontSize: 12 }} />
                                    <YAxis stroke="#E0E0E0" tick={{ fill: '#E0E0E0', fontSize: 12 }} label={{ value: 'kWh', angle: -90, position: 'insideLeft', fill: '#E0E0E0' }}/>
                                    <Tooltip contentStyle={{ backgroundColor: '#002020', border: '1px solid #FFDF00' }} labelStyle={{ color: '#E0E0E0' }}/>
                                    <Legend wrapperStyle={{color: '#E0E0E0'}} />
                                    <Line type="monotone" dataKey="usage" stroke="#38bdf8" strokeWidth={2} dot={false} name="Live Usage" />
                                    <Line type="monotone" dataKey="prediction" stroke="#FFDF00" strokeWidth={2} strokeDasharray="5 5" dot={false} name="AI Forecast" />
                                </LineChart>
                            </ResponsiveContainer>
                        </Card>
                        <Card>
                            <h2 className="text-xl font-bold text-brand-text mb-4">Smart Device Control</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {devices.map(device => (
                                    <div key={device.id} className="bg-secondary p-4 rounded-lg flex justify-between items-center">
                                        <div>
                                            <p className="font-semibold text-brand-text">{device.name}</p>
                                            <p className="text-sm text-brand-text-secondary">{device.power} kWh</p>
                                        </div>
                                        <button onClick={() => toggleDevice(device.id)} className={`w-14 h-8 rounded-full flex items-center transition-colors ${device.isOn ? 'bg-primary' : 'bg-gray-500'}`}>
                                            <span className={`w-6 h-6 bg-white rounded-full shadow-md transform transition-transform ${device.isOn ? 'translate-x-7' : 'translate-x-1'}`}></span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    {/* Right Column: AI Insights */}
                    <div className="space-y-6">
                         <Card>
                            <div className="flex justify-between items-center mb-2">
                                <h2 className="text-xl font-bold text-brand-text">AI Anomaly Feed</h2>
                                <AnomalyIcon/>
                            </div>
                            {lastUpdated && <p className="text-xs text-brand-text-secondary mb-4">Last checked: {lastUpdated.toLocaleTimeString()}</p>}
                            <div className="space-y-3 h-48 overflow-y-auto pr-2">
                                {anomalies.length === 0 && <p className="text-brand-text-secondary">No anomalies detected.</p>}
                                {anomalies.map((anomaly, index) => (
                                    <div key={index} className="flex items-start space-x-3 text-sm p-2 rounded-md bg-secondary/50 border-l-4 border-red-500">
                                        <span className="text-red-500 mt-1"><AnomalyIcon /></span>
                                        <p className="text-brand-text-secondary">{anomaly.text}</p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                        <Card>
                           <div className="flex justify-between items-center mb-2">
                                <h2 className="text-xl font-bold text-brand-text">Smart Suggestions</h2>
                                <SuggestionIcon/>
                            </div>
                            <p className="text-xs text-brand-text-secondary mb-4">Powered by Gemini</p>
                            <div className="space-y-3 h-48 overflow-y-auto pr-2">
                               {suggestions.length === 0 && <p className="text-brand-text-secondary">No suggestions at the moment.</p>}
                               {suggestions.map((suggestion, index) => (
                                    <div key={index} className="flex items-start space-x-3 text-sm p-2 rounded-md bg-secondary/50 border-l-4 border-primary">
                                        <span className="text-primary mt-1"><SuggestionIcon /></span>
                                        <p className="text-brand-text-secondary">{suggestion.text}</p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}