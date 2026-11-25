import { useState, useEffect } from 'react'
import {
  ArrowRight,
  MapPin,
  Navigation,
  CalendarDays,
  Clock,
  Truck,
  CloudSun,
  Route,
  ShieldCheck,
  Zap,
  Compass,
} from 'lucide-react'
import { analyzeRoutes } from './services/api'
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Popup,
  useMap,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
function FitMapToRoute({ coordinates }) {
  const map = useMap()

  useEffect(() => {
    if (coordinates && coordinates.length > 0) {
      const bounds = coordinates.map(coord => [
        coord[0],
        coord[1],
      ])

      map.fitBounds(bounds, {
        padding: [40, 40],
      })
    }
  }, [coordinates, map])

  return null
}

function calculateForecastRisk(wind, rain, snow, loadWeight) {
  if (
    !Number.isFinite(wind) ||
    !Number.isFinite(rain) ||
    !Number.isFinite(snow)
  ) {
    return 'Unavailable'
  }

  const weight = Number(loadWeight) || 0

  const riskLevels = {
    Low: 1,
    Moderate: 2,
    High: 3,
    Severe: 4,
    'No Travel': 5
  }


  // Wind risk
  let windRisk = 'Low'

  if (wind >= 55) {
    windRisk = 'No Travel'
  } else if (wind >= 45) {
    windRisk = weight > 30000 ? 'No Travel' : 'Severe'
  } else if (wind >= 35) {
    windRisk = weight > 40000 ? 'Severe' : 'High'
  } else if (wind >= 25) {
    windRisk = 'Moderate'
  }

  // Rain risk
  let rainRisk = 'Low'

  if (rain > 1) {
    rainRisk = 'No Travel'
  } else if (rain >= 0.5) {
    rainRisk = 'Severe'
  } else if (rain >= 0.25) {
    rainRisk = 'High'
  } else if (rain >= 0.1) {
    rainRisk = 'Moderate'
  }

  // Snow risk
  let snowRisk = 'Low'

  if (snow > 3) {
    snowRisk = 'No Travel'
  } else if (snow >= 2) {
    snowRisk = 'Severe'
  } else if (snow >= 1) {
    snowRisk = 'High'
  } else if (snow >= 0.5) {
    snowRisk = 'Moderate'
  }

  const risks = [windRisk, rainRisk, snowRisk]

  return risks.reduce((highest, current) =>
    riskLevels[current] > riskLevels[highest] ? current : highest
  )
}

function App() {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [load, setLoad] = useState('')
  const [interval, setInterval] = useState('25')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
const [result, setResult] = useState(null)
const [expandedRoute, setExpandedRoute] = useState(null)
const [selectedRoute, setSelectedRoute] = useState(null)
const [forecastRoute, setForecastRoute] = useState(null)
const [selectedCheckpoint, setSelectedCheckpoint] = useState(0)
const [showHeatmap, setShowHeatmap] = useState(true)
const [forecastHour, setForecastHour] = useState(0)
const forecastSelectedRoute =
  result?.routes?.find(
    route => route.route_id === forecastRoute
  ) ?? result?.routes?.[0] ?? null

const forecastSelectedCheckpoint =
  forecastSelectedRoute?.checkpoints?.[selectedCheckpoint] ?? null

const forecastData =
  forecastSelectedCheckpoint?.hourly_forecast ?? null

const checkpointForecastIndex =
  forecastSelectedCheckpoint?.weather?.forecast_index ?? 0

const forecastIndex = Math.min(
  checkpointForecastIndex + forecastHour,
  (forecastData?.time?.length ?? 1) - 1
)
const selectedForecast = {
  time: forecastData?.time?.[forecastIndex],
  wind: forecastData?.wind_speed?.[forecastIndex],
  rain: forecastData?.rain?.[forecastIndex],
  snow: forecastData?.snowfall?.[forecastIndex]
}

const forecastRisk = calculateForecastRisk(
  selectedForecast.wind,
  selectedForecast.rain,
  selectedForecast.snow,
  load
)
const forecastTimeline = Array.from({ length: 49 }, (_, hour) => {
  const wind = forecastData?.wind_speed?.[hour]
  const rain = forecastData?.rain?.[hour]
  const snow = forecastData?.snowfall?.[hour]

  return {
    hour,
    risk: calculateForecastRisk(wind, rain, snow, load)
  }
})

const routeForecastReadings =
  forecastSelectedRoute?.checkpoints?.map(checkpoint => {
    const hourly = checkpoint.hourly_forecast
    const baseIndex = checkpoint.weather?.forecast_index ?? 0

    const weatherIndex = Math.min(
      baseIndex + forecastHour,
      (hourly?.time?.length ?? 1) - 1
    )

    return {
      wind: hourly?.wind_speed?.[weatherIndex],
      rain: hourly?.rain?.[weatherIndex],
      snow: hourly?.snowfall?.[weatherIndex]
    }
  }) ?? []

const routeForecastSummary = {
  wind: Math.max(
    0,
    ...routeForecastReadings
      .map(item => item.wind)
      .filter(Number.isFinite)
  ),
  rain: Math.max(
    0,
    ...routeForecastReadings
      .map(item => item.rain)
      .filter(Number.isFinite)
  ),
  snow: Math.max(
    0,
    ...routeForecastReadings
      .map(item => item.snow)
      .filter(Number.isFinite)
  )
}

const routeForecastTimeline = Array.from({ length: 49 }, (_, hour) => {
  const readings = forecastSelectedRoute?.checkpoints?.map(checkpoint => {
   const hourly = checkpoint.hourly_forecast
const baseIndex = checkpoint.weather?.forecast_index ?? 0

const weatherIndex = Math.min(
  baseIndex + hour,
  (hourly?.time?.length ?? 1) - 1
)

return {
  wind: hourly?.wind_speed?.[weatherIndex],
  rain: hourly?.rain?.[weatherIndex],
  snow: hourly?.snowfall?.[weatherIndex]
}
  }) ?? []

  const winds = readings.map(item => item.wind).filter(Number.isFinite)
  const rains = readings.map(item => item.rain).filter(Number.isFinite)
  const snows = readings.map(item => item.snow).filter(Number.isFinite)

  return {
    hour,
    risk: calculateForecastRisk(
      winds.length ? Math.max(...winds) : undefined,
      rains.length ? Math.max(...rains) : undefined,
      snows.length ? Math.max(...snows) : undefined,
      load
    )
  }
})

async function handleSubmit(e) {
  e.preventDefault()

  if (!origin.trim() || !destination.trim() || !date || !time || !load) {
    setMessage('Please complete all trip details.')
    return
  }

  if (origin.trim().toLowerCase() === destination.trim().toLowerCase()) {
    setMessage('Origin and destination must be different.')
    return
  }

  if (Number(load) <= 0) {
    setMessage('Please enter a valid truck load.')
    return
  }
  const selectedDateTime = new Date(`${date}T${time}`)
if (selectedDateTime < new Date()) {
  setMessage('Departure date and time cannot be in the past.')
  return
}
  setLoading(true)
  setResult(null)
  setMessage('Analyzing routes. Please wait...')

  try {
    const data = await analyzeRoutes({
      origin: origin.trim(),
      destination: destination.trim(),
      interval: Number(interval),
      departure_time: `${date}T${time}:00`,
      load_weight: Number(load),
    })
console.log('Route coordinates:', data.routes.map(route => route.coordinates.slice(0, 3)))
console.log(
  'Hourly forecast:',
  data.routes[0].checkpoints[0].hourly_forecast
)
    setResult(data)
    setSelectedRoute(
  data.recommendation?.route_id ?? data.routes[0]?.route_id ?? null
)
setForecastRoute(data.recommendation?.route_id ?? data.routes[0]?.route_id ?? null)
setSelectedCheckpoint(0)
setForecastHour(0)
    setMessage(data.message || 'Route analysis completed.')
  } catch (error) {
    setMessage(
      error.response?.data?.message || error.message || 'Unable to analyze routes.'
    )
  } finally {
    setLoading(false)
  }
}


  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#172B4D]">
      {/* Navigation */}
      <header className="border-b border-[#E9E7E0] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#183B63] text-white">
              <Navigation size={21} />
            </div>
            <div>
              <h1
  style={{ color: '#183B63' }}
  className="text-xl font-extrabold tracking-[0.16em]"
>
  VELTRIX
</h1>
<p
  style={{ color: '#52677F' }}
  className="text-[10px] font-bold tracking-[0.19em]"
>
  INTELLIGENT ROUTING
</p>
            </div>
          </div>

          <nav className="hidden items-center gap-8 text-sm font-medium text-[#66758A] md:flex">
            <a href="#dashboard" className="text-[#183B63]">Dashboard</a>
            <a href="#trip-form" className="hover:text-[#183B63]">Plan a trip</a>
            <a href="#analysis" className="hover:text-[#183B63]">Route analysis</a>
          </nav>

          <div className="rounded-full bg-[#EEF3F8] px-4 py-2 text-xs font-semibold text-[#315B83]">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
            {loading
  ? 'Analyzing routes'
  : result
    ? 'Analysis complete'
    : message
      ? 'Analysis failed'
      : 'System ready'}
          </div>
        </div>
      </header>

      <main id="dashboard" className="mx-auto max-w-7xl px-6 py-10">
        {/* Welcome */}
        <section className="mb-9">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#7890A8]">
            WEATHER-AWARE TRUCK ROUTING
          </p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Plan your next journey.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#758196]">
            Make smarter transportation decisions with weather-aware route
            planning and intelligent risk assessment.
          </p>
        </section>

       
{/* Feature highlights */}
<section className="mb-8 grid gap-4 sm:grid-cols-3">
  <div className="flex items-center gap-4 rounded-2xl border border-[#EAE8E1] bg-white p-5">
    <div className="rounded-xl bg-[#EEF3F8] p-3 text-[#315B83]">
      <Route size={22} />
    </div>
    <div>
      <p className="text-sm font-bold">
        {result?.routes?.length ?? 3} Route Options
      </p>
      <p className="mt-1 text-xs text-[#8993A2]">
        {result ? 'Routes generated' : 'Compare alternatives'}
      </p>
    </div>
  </div>

  <div className="flex items-center gap-4 rounded-2xl border border-[#EAE8E1] bg-white p-5">
    <div className="rounded-xl bg-[#FDF3E5] p-3 text-[#C18A42]">
      <CloudSun size={22} />
    </div>
    <div>
      <p className="text-sm font-bold">
        {result
          ? `${result.routes?.reduce((total, route) => total + (route.checkpoints?.length ?? 0), 0) ?? 0} Checks`
          : 'Weather Intelligence'}
      </p>
      <p className="mt-1 text-xs text-[#8993A2]">
        {result ? 'Across all routes' : 'Checkpoint forecasts'}
      </p>
    </div>
  </div>

  <div className="flex items-center gap-4 rounded-2xl border border-[#EAE8E1] bg-white p-5">
    <div className="rounded-xl bg-[#EAF4EF] p-3 text-[#4D896B]">
      <ShieldCheck size={22} />
    </div>
    <div>
      <p className="text-sm font-bold">
        {result?.recommendation?.route_id
          ? result.recommendation.route_id
          : 'Safety First'}
      </p>
      <p className="mt-1 text-xs text-[#8993A2]">
        {result ? 'Recommended route' : 'Load-based risk analysis'}
      </p>
    </div>
  </div>
</section>


        {/* Main form */}
        <section id="trip-form" className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-2xl border border-[#EAE8E1] bg-white p-6 shadow-sm md:p-8">
            <div className="mb-7 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold">Plan your trip</h3>
                <p className="mt-1 text-sm text-[#8993A2]">
                  Enter your truck journey details below.
                </p>
              </div>
              <div className="rounded-xl bg-[#EEF3F8] p-3 text-[#315B83]">
                <Compass size={23} />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Locations */}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Origin
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3.5 text-[#7890A8]" size={18} />
                    <input
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                      placeholder="Enter starting location"
                      className="w-full rounded-xl border border-[#E4E7EB] bg-[#FCFCFB] py-3 pl-10 pr-3 text-sm outline-none transition focus:border-[#527CA6] focus:ring-2 focus:ring-[#527CA6]/10"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Destination
                  </label>
                  <div className="relative">
                    <Navigation className="absolute left-3 top-3.5 text-[#7890A8]" size={18} />
                    <input
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder="Enter destination"
                      className="w-full rounded-xl border border-[#E4E7EB] bg-[#FCFCFB] py-3 pl-10 pr-3 text-sm outline-none transition focus:border-[#527CA6] focus:ring-2 focus:ring-[#527CA6]/10"
                    />
                  </div>
                </div>
              </div>

              {/* Departure */}
              <div>
                <label className="mb-3 block text-sm font-semibold">
                  Departure details
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 flex items-center gap-2 text-xs font-medium text-[#8993A2]">
                      <CalendarDays size={15} /> Departure date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E4E7EB] bg-[#FCFCFB] px-3 py-3 text-sm outline-none focus:border-[#527CA6]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 flex items-center gap-2 text-xs font-medium text-[#8993A2]">
                      <Clock size={15} /> Departure time
                    </label>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full rounded-xl border border-[#E4E7EB] bg-[#FCFCFB] px-3 py-3 text-sm outline-none focus:border-[#527CA6]"
                    />
                  </div>
                </div>
              </div>

              {/* Load */}
              <div>
                <label className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Truck size={17} className="text-[#7890A8]" />
                  Truck load weight
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    value={load}
                    onChange={(e) => setLoad(e.target.value)}
                    placeholder="Enter total load weight"
                    className="w-full rounded-xl border border-[#E4E7EB] bg-[#FCFCFB] px-4 py-3 pr-20 text-sm outline-none focus:border-[#527CA6]"
                  />
                  <span className="absolute right-4 top-3.5 text-xs font-semibold text-[#8993A2]">
                    Pounds (lb)
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#8993A2]">
                  Load weight helps determine wind-related truck safety risks.
                </p>
              </div>

              {/* Sampling interval */}
              <div>
                <label className="mb-3 block text-sm font-semibold">
                  Weather sampling interval
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {['10', '25', '50'].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setInterval(value)}
                      className={`rounded-xl border py-3 text-sm font-semibold transition ${
                        interval === value
                          ? 'border-[#315B83] bg-[#EEF3F8] text-[#244C73]'
                          : 'border-[#E4E7EB] bg-white text-[#778397] hover:border-[#AAB9C8]'
                      }`}
                    >
                      {value} miles
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[#8993A2]">
                  Weather will be checked at every selected distance along the route.
                </p>
              </div>

              {message && (
                <div className="rounded-xl bg-[#EEF3F8] px-4 py-3 text-sm text-[#315B83]">
                  {message}
                </div>
              )}

              <button
  type="submit"
  disabled={loading}
  className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#183B63] px-5 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#244F7D] disabled:cursor-not-allowed disabled:opacity-60"
>
  {loading ? 'Analyzing Routes...' : 'Analyze Routes'}
  <ArrowRight size={18} />
</button>
            </form>
          </div>

          {/* Right side information */}
          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl bg-[#183B63] p-7 text-white">
              <div className="mb-7 flex items-center justify-between">
                <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#D5E4F3]">
                  VELTRIX INTELLIGENCE
                </span>
                <Zap size={20} className="text-[#E8C68A]" />
              </div>

              <h3 className="text-2xl font-bold leading-snug">
                Every mile deserves a smarter decision.
              </h3>
              <p className="mt-3 text-sm leading-6 text-[#C5D4E4]">
                Evaluate weather conditions, truck load and travel time before
                choosing your route.
              </p>

              
<div className="mt-8 grid grid-cols-2 gap-3">
  <div className="rounded-xl bg-white/10 p-4">
    <CloudSun size={20} className="mb-3 text-[#E8C68A]" />
    <p className="text-xs text-[#C5D4E4]">Weather checks</p>
    <p className="mt-1 text-sm font-bold">
      {result
        ? `${result.routes?.find(route => route.route_id === selectedRoute)?.checkpoints?.length ?? 0} Checkpoints`
        : 'Awaiting trip'}
    </p>
  </div>

  <div className="rounded-xl bg-white/10 p-4">
  <ShieldCheck size={20} className="mb-3 text-[#A8D9BD]" />
  <p className="text-xs text-[#C5D4E4]">Route risk</p>
  <p className="mt-1 text-sm font-bold">
    {result
      ? result.routes?.find(route => route.route_id === selectedRoute)?.overall_risk ?? 'Unavailable'
      : 'Awaiting analysis'}
  </p>
</div>
</div>

            </div>

            <div className="rounded-2xl border border-[#EAE8E1] bg-white p-6">
              <h3 className="font-bold">How VELTRIX works</h3>
              <div className="mt-5 space-y-5">
                {[
                  ['01', 'Enter your journey', 'Provide locations and truck details.'],
                  ['02', 'Analyze weather', 'Check forecast conditions along each route.'],
                  ['03', 'Find a safer route', 'Compare risk and travel time.'],
                ].map(([number, title, description]) => (
                  <div key={number} className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F8] text-xs font-bold text-[#315B83]">
                      {number}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="mt-1 text-xs leading-5 text-[#8993A2]">
                        {description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Route analysis placeholder */}
        <section id="analysis" className="mt-8 rounded-2xl border border-[#EAE8E1] bg-white p-7 md:p-9">
          
<div className="flex flex-wrap items-center justify-between gap-4">
  <div>
    <h3 className="text-xl font-bold">Route analysis</h3>
    <p className="mt-1 text-sm text-[#8993A2]">
      Your route alternatives and weather risk assessment.
    </p>
  </div>

  <span
    className={`rounded-full px-4 py-2 text-xs font-semibold ${
      loading
        ? 'bg-amber-50 text-amber-700'
        : result?.recommendation
          ? 'bg-emerald-50 text-emerald-700'
          : result
            ? 'bg-red-50 text-red-700'
            : 'bg-[#F4F1E9] text-[#8D7958]'
    }`}
  >
    {loading
      ? 'Analyzing routes...'
      : result?.recommendation
        ? 'Analysis completed'
        : result
          ? 'No safe route found'
          : 'Awaiting trip details'}
  </span>
</div>

{result && result.routes && result.routes.length > 0 ? (
  <div className="mt-7 space-y-5">
    {result.recommendation && (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck size={21} />
          <h4 className="font-bold">Safest Route Recommended</h4>
        </div>
        <p className="mt-2 text-lg font-bold text-[#183B63]">
          {result.recommendation.name}
        </p>
        <p className="mt-1 text-sm text-[#52677F]">
          {Number(result.recommendation.distance_miles).toFixed(1)} miles
          {' · '}
          {Math.floor(result.recommendation.duration_minutes / 60)} hr{' '}
          {Math.round(result.recommendation.duration_minutes % 60)} min
        </p>
      </div>
    )}
    {(() => {
      const activeRoute =
        result.routes.find(route => route.route_id === selectedRoute) ??
        result.routes[0]

      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-[#E4E7EB] bg-[#FAFBFC] p-4">
            <p className="text-xs text-[#8993A2]">Selected route</p>
            <p className="mt-2 text-lg font-bold text-[#183B63]">
              {activeRoute.name}
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E7EB] bg-[#FAFBFC] p-4">
            <p className="text-xs text-[#8993A2]">Total distance</p>
            <p className="mt-2 text-lg font-bold text-[#183B63]">
              {Number(activeRoute.distance_miles).toFixed(1)} miles
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E7EB] bg-[#FAFBFC] p-4">
            <p className="text-xs text-[#8993A2]">Estimated travel time</p>
            <p className="mt-2 text-lg font-bold text-[#183B63]">
              {Math.floor(activeRoute.duration_minutes / 60)} hr{' '}
              {Math.round(activeRoute.duration_minutes % 60)} min
            </p>
          </div>

          <div className="rounded-xl border border-[#E4E7EB] bg-[#FAFBFC] p-4">
            <p className="text-xs text-[#8993A2]">Weather checkpoints</p>
            <p className="mt-2 text-lg font-bold text-[#183B63]">
              {activeRoute.checkpoints?.length ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#E4E7EB] bg-[#FAFBFC] p-4">
            <p className="text-xs text-[#8993A2]">Average risk</p>
            <p className="mt-2 text-lg font-bold text-[#183B63]">
              {activeRoute.average_risk ?? 'Unavailable'}
            </p>
          </div>

        </div>
      )
    })()}
    {!result.recommendation && (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        No safe route is available for the selected journey.
      </div>
    )}

    <h4 className="font-bold text-[#183B63]">
      Available Route Alternatives
    </h4>

    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {result.routes.map((route) => (
        <div
  key={route.route_id}
  
  className={`rounded-xl border p-5 cursor-pointer transition-all ${
    selectedRoute === route.route_id
      ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200'
      : 'border-[#E4E7EB] bg-white hover:border-blue-300'
  }`}
>
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-[#183B63]">
              {route.name}
            </h4>

            {result.recommendation?.route_id === route.route_id ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                Recommended
              </span>
            ) : (
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                route.unsafe
                  ? 'bg-red-100 text-red-700'
                  : 'bg-[#EEF3F8] text-[#315B83]'
              }`}>
                {route.unsafe ? 'Unsafe' : 'Alternative'}
              </span>
            )}
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#8993A2]">Distance</span>
              <span className="font-semibold">
                {Number(route.distance_miles).toFixed(1)} miles
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8993A2]">Travel time</span>
              <span className="font-semibold">
                {Math.floor(route.duration_minutes / 60)} hr{' '}
                {Math.round(route.duration_minutes % 60)} min
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8993A2]">Severe miles</span>
              <span className="font-semibold">{route.severe_miles}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8993A2]">High-risk miles</span>
              <span className="font-semibold">{route.high_miles}</span>
            </div>

                       <div className="flex justify-between">
              <span className="text-[#8993A2]">Average risk</span>
              <span className="font-semibold">
                {route.average_risk}
              </span>
            </div>
          </div>

          <button
            onClick={() =>
              setExpandedRoute(
                expandedRoute === route.route_id ? null : route.route_id
              )
            }
            className="mt-5 w-full rounded-lg border border-[#DCE4EC] bg-[#EEF3F8] px-4 py-3 text-sm font-semibold text-[#315B83] transition hover:bg-[#E2EBF4]"
          >
            {expandedRoute === route.route_id
              ? 'Hide checkpoint weather'
              : 'View checkpoint weather'}
          </button>

          {expandedRoute === route.route_id && (
            <div className="mt-5 space-y-4">
              <h5 className="font-bold text-[#183B63]">
                Weather checkpoints
              </h5>

              {route.checkpoints.map((checkpoint, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-[#E4E7EB] bg-[#FAFBFC] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      Checkpoint {index + 1}
                    </span>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      checkpoint.risk_level === 'Low'
                        ? 'bg-emerald-100 text-emerald-700'
                        : checkpoint.risk_level === 'Moderate'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-100 text-red-700'
                    }`}>
                      {checkpoint.risk_level}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#8993A2]">Distance</span>
                      <span className="font-medium">
                        {checkpoint.distance_miles} miles
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-[#8993A2]">ETA</span>
                      <span className="font-medium">
                        {new Date(checkpoint.eta).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-[#8993A2]">Wind</span>
                      <span className="font-medium">
                        {checkpoint.weather?.wind_mph ?? 'N/A'} mph
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-[#8993A2]">Rain</span>
                      <span className="font-medium">
                        {checkpoint.weather?.rain_inches ?? 'N/A'} inches
                      </span>
                    </div>

                    <div className="flex justify-between">
                      <span className="text-[#8993A2]">Snow</span>
                      <span className="font-medium">
                        {checkpoint.weather?.snowfall_inches ?? 'N/A'} inches
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div> 
      ))}
    </div>
  </div>
) : (
  <div className="mt-7 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#D9DFE5] bg-[#FAFBFC] px-5 text-center">
    <div className="mb-4 rounded-2xl bg-[#EEF3F8] p-4 text-[#315B83]">
      <Compass size={30} />
    </div>
    <h4 className="font-semibold">Your routes will appear here</h4>
    <p className="mt-2 max-w-sm text-sm leading-6 text-[#8993A2]">
      Enter your trip details above to begin. VELTRIX will compare
      alternative routes based on weather conditions, safety and travel time.
    </p>
  </div>
)}

               </section>

        {/* Route Map */}

        {/* 48-Hour Forecast Timeline */}
        {result && forecastSelectedRoute && (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">
                48-Hour Forecast Timeline
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Explore upcoming weather conditions along your route.
              </p>
            </div>

            {/* Route Selection */}
            <div className="mb-6">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">
                Select Route
              </h3>

              <div className="flex flex-wrap gap-3">
                {result.routes.map(route => (
                  <button
                    key={route.route_id}
                    type="button"
                    onClick={() => {
  setSelectedRoute(route.route_id)
  setForecastRoute(route.route_id)
  setSelectedCheckpoint(0)
  setForecastHour(0)
}}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                      forecastSelectedRoute.route_id === route.route_id
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {route.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Forecast Hour Slider */}
            <div className="mb-6 rounded-xl bg-slate-50 p-5">
              <div className="mb-3 flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-700">
                  Forecast Hour
                </label>
                <span className="font-bold text-blue-600">
                  +{forecastHour} hours
                </span>
              </div>

              <input
                type="range"
                min="0"
                max="48"
                step="1"
                value={forecastHour}
                onChange={e => setForecastHour(Number(e.target.value))}
                className="w-full cursor-pointer accent-blue-600"
              />

{/* Color-coded 48-hour risk timeline */}
<div className="mt-5">
  <div className="flex justify-between items-center mb-2">
    <h3 className="text-sm font-semibold text-slate-700">
      Hourly Risk Timeline
    </h3>
    <span className="text-xs text-slate-500">
      Click an hour to view its forecast
    </span>
  </div>

  <div className="flex gap-1 overflow-x-auto pb-2">
    {forecastTimeline.map(item => (
      <button
        key={item.hour}
        type="button"
        title={`Hour ${item.hour}: ${item.risk}`}
        onClick={() => setForecastHour(item.hour)}
        className={`h-8 min-w-3 flex-1 rounded-sm ${
          item.risk === 'Low'
            ? 'bg-green-500'
            : item.risk === 'Moderate'
            ? 'bg-yellow-400'
            : item.risk === 'High'
            ? 'bg-orange-500'
            : item.risk === 'Severe'
            ? 'bg-red-500'
            : item.risk === 'No Travel'
            ? 'bg-red-900'
            : 'bg-gray-300'
        } ${
          forecastHour === item.hour
            ? 'ring-2 ring-blue-700 ring-offset-2'
            : ''
        }`}
      />
    ))}
  </div>

  <div className="flex justify-between text-xs text-slate-500 mt-1">
    <span>0h</span>
    <span>12h</span>
    <span>24h</span>
    <span>36h</span>
    <span>48h</span>
  </div>
</div>


              <div className="mt-2 flex justify-between text-xs text-slate-500">
                <span>Now</span>
                <span>24 hours</span>
                <span>48 hours</span>
              </div>
            </div>

            {/* Route-Wide Weather Summary */}
            <div className="mb-6">
              <h3 className="mb-3 font-semibold text-slate-800">
                Maximum Weather Across Route Checkpoints
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-sm text-slate-600">Wind Speed</p>
                  <p className="mt-1 text-2xl font-bold text-blue-700">
                    {routeForecastSummary.wind.toFixed(1)} mph
                  </p>
                </div>

                <div className="rounded-xl bg-cyan-50 p-4">
                  <p className="text-sm text-slate-600">Rainfall</p>
                  <p className="mt-1 text-2xl font-bold text-cyan-700">
                    {routeForecastSummary.rain.toFixed(2)} in
                  </p>
                </div>

                <div className="rounded-xl bg-indigo-50 p-4">
                  <p className="text-sm text-slate-600">Snowfall</p>
                  <p className="mt-1 text-2xl font-bold text-indigo-700">
                    {routeForecastSummary.snow.toFixed(2)} in
                  </p>
                </div>
              </div>
            </div>

{/* Route-Wide Risk Timeline */}
<div className="mb-6 rounded-xl border border-slate-200 p-4">
  <h3 className="mb-2 font-semibold text-slate-800">
    Overall Route Risk Timeline
  </h3>

  <p className="mb-4 text-sm text-slate-500">
    Highest weather risk across all checkpoints for each hour
  </p>

  <div className="flex gap-1 overflow-x-auto pb-2">
    {routeForecastTimeline.map(item => (
      <button
        key={item.hour}
        type="button"
        title={`Hour ${item.hour}: ${item.risk}`}
        onClick={() => setForecastHour(item.hour)}
        className={`h-9 min-w-3 flex-1 rounded-sm ${
          item.risk === 'Low'
            ? 'bg-green-500'
            : item.risk === 'Moderate'
            ? 'bg-yellow-400'
            : item.risk === 'High'
            ? 'bg-orange-500'
            : item.risk === 'Severe'
            ? 'bg-red-500'
            : item.risk === 'No Travel'
            ? 'bg-red-900'
            : 'bg-gray-300'
        } ${
          forecastHour === item.hour
            ? 'ring-2 ring-blue-700 ring-offset-2'
            : ''
        }`}
      />
    ))}
  </div>

  <div className="mt-2 flex justify-between text-xs text-slate-500">
    <span>0h</span>
    <span>12h</span>
    <span>24h</span>
    <span>36h</span>
    <span>48h</span>
  </div>

  <div className="mt-4 flex flex-wrap gap-4 text-xs">
    <span className="flex items-center gap-1">
      <span className="h-3 w-3 rounded-sm bg-green-500" /> Low
    </span>
    <span className="flex items-center gap-1">
      <span className="h-3 w-3 rounded-sm bg-yellow-400" /> Moderate
    </span>
    <span className="flex items-center gap-1">
      <span className="h-3 w-3 rounded-sm bg-orange-500" /> High
    </span>
    <span className="flex items-center gap-1">
      <span className="h-3 w-3 rounded-sm bg-red-500" /> Severe
    </span>
    <span className="flex items-center gap-1">
      <span className="h-3 w-3 rounded-sm bg-red-900" /> No Travel
    </span>
  </div>
</div>


            {/* Individual Checkpoint Forecast */}
            <div className="border-t border-slate-200 pt-6">
              <h3 className="mb-3 font-semibold text-slate-800">
                Checkpoint Weather Details
              </h3>

              <label className="mb-2 block text-sm text-slate-600">
                Select Checkpoint
              </label>

              <select
                value={selectedCheckpoint}
                onChange={e => setSelectedCheckpoint(Number(e.target.value))}
                className="mb-5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
              >
                {forecastSelectedRoute.checkpoints.map((checkpoint, index) => (
                  <option key={index} value={index}>
                    Checkpoint {index + 1} — {checkpoint.distance_miles} miles
                  </option>
                ))}
              </select>

              {selectedForecast.time ? (
                <>
                  <p className="mb-4 text-sm font-medium text-slate-600">
                    Forecast Time: {new Date(selectedForecast.time).toLocaleString()}
                  </p>

<div className="mb-5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
  <div>
    <p className="text-sm text-slate-500">
      Forecast Risk Level
    </p>
    <p className="mt-1 text-lg font-bold text-slate-800">
      {forecastRisk}
    </p>
  </div>

  <span
    className={`rounded-full px-4 py-2 text-sm font-bold ${
      forecastRisk === 'Low'
        ? 'bg-green-100 text-green-700'
        : forecastRisk === 'Moderate'
        ? 'bg-yellow-100 text-yellow-700'
        : forecastRisk === 'High'
        ? 'bg-orange-100 text-orange-700'
        : forecastRisk === 'Severe'
        ? 'bg-red-100 text-red-700'
        : forecastRisk === 'No Travel'
        ? 'bg-red-200 text-red-900'
        : 'bg-gray-200 text-gray-700'
    }`}
  >
    {forecastRisk}
  </span>
</div>


                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <p className="text-sm text-slate-500">Wind Speed</p>
                      <p className="mt-1 text-xl font-bold text-slate-800">
                        {selectedForecast.wind?.toFixed(1) ?? 'N/A'} mph
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <p className="text-sm text-slate-500">Rainfall</p>
                      <p className="mt-1 text-xl font-bold text-slate-800">
                        {selectedForecast.rain?.toFixed(2) ?? 'N/A'} in
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <p className="text-sm text-slate-500">Snowfall</p>
                      <p className="mt-1 text-xl font-bold text-slate-800">
                        {selectedForecast.snow?.toFixed(2) ?? 'N/A'} in
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-amber-600">
                  Forecast data is unavailable for this checkpoint.
                </p>
              )}
            </div>
          </section>
        )}

        {result && result.routes && result.routes.length > 0 && (
          <section className="mt-8 rounded-2xl border border-[#EAE8E1] bg-white p-7 md:p-9">
            <h3 className="text-xl font-bold">Route map</h3>
            <p className="mt-1 text-sm text-[#8993A2]">
              Visual overview of the generated route alternatives.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
  {[
    { label: 'Low', color: '#16A34A' },
    { label: 'Moderate', color: '#EAB308' },
    { label: 'High', color: '#F97316' },
    { label: 'Severe', color: '#DC2626' },
    { label: 'No Travel', color: '#7F1D1D' },
  ].map((item) => (
    <div key={item.label} className="flex items-center gap-2">
      <span
        className="h-3 w-3 rounded-full"
        style={{ backgroundColor: item.color }}
      />
      {item.label}
    </div>
  ))}
</div>

           <div className="mt-6 overflow-hidden rounded-xl">
<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
  <div>
    <p className="text-sm font-bold text-[#183B63]">
      Weather Risk Heatmap
    </p>
    <p className="mt-1 text-xs text-[#8993A2]">
      {forecastData?.time?.[forecastIndex]
        ? `Forecast: ${new Date(forecastData.time[forecastIndex]).toLocaleString()}`
        : 'Select a trip to view weather conditions'}
    </p>
  </div>

  <button
    onClick={() => setShowHeatmap(!showHeatmap)}
    className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
      showHeatmap
        ? 'bg-[#183B63] text-white hover:bg-[#244D78]'
        : 'border border-[#DCE4EC] bg-white text-[#315B83] hover:bg-[#EEF3F8]'
    }`}
  >
    {showHeatmap ? 'Hide Weather Heatmap' : 'Show Weather Heatmap'}
  </button>
</div>

  <MapContainer
    center={[
      result.routes[0].coordinates[0][0],
      result.routes[0].coordinates[0][1],
    ]}
    zoom={6}
    scrollWheelZoom={true}
    style={{ height: '500px', width: '100%' }}
  >
    <FitMapToRoute
      coordinates={result.routes.flatMap(route => route.coordinates)}
    />

    <TileLayer
      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
    />

                {result.routes.map((route) => (
<Polyline
  key={route.route_id}
  positions={route.coordinates.map((coord) => [
    coord[0],
    coord[1],
  ])}
  pathOptions={{
    color:
      result.recommendation?.route_id === route.route_id
        ? '#16A34A'
        : route.route_id === 1
          ? '#2563EB'
          : route.route_id === 2
            ? '#F59E0B'
            : '#9333EA',
   weight: selectedRoute === route.route_id ? 8 : 4,
opacity: selectedRoute === route.route_id ? 1 : 0.35,
    dashArray:
      result.recommendation?.route_id === route.route_id
        ? null
        : route.route_id === 1
          ? '8, 6'
          : route.route_id === 2
            ? '3, 7'
            : null,
  }}
/>
                ))}
               {showHeatmap && (
  <>
    {/* Dynamic Weather Risk Heatmap */}
    {result.routes
      .filter(route => route.route_id === selectedRoute)
      .map(route => {
        const riskColors = {
          Low: '#16A34A',
          Moderate: '#EAB308',
          High: '#F97316',
          Severe: '#DC2626',
          'No Travel': '#7F1D1D',
        }

        return route.checkpoints.slice(0, -1).map((checkpoint, index) => {
          const hourly = checkpoint.hourly_forecast

          const baseIndex = checkpoint.weather?.forecast_index ?? 0

          const weatherIndex = Math.min(
            baseIndex + forecastHour,
            (hourly?.time?.length ?? 1) - 1
          )

          const currentRisk = calculateForecastRisk(
            hourly?.wind_speed?.[weatherIndex],
            hourly?.rain?.[weatherIndex],
            hourly?.snowfall?.[weatherIndex],
            load
          )

          const nextCheckpoint = route.checkpoints[index + 1]

          return (
            <Polyline
              key={`heat-${route.route_id}-${index}`}
              positions={[
                [checkpoint.latitude, checkpoint.longitude],
                [nextCheckpoint.latitude, nextCheckpoint.longitude],
              ]}
              pathOptions={{
                color: riskColors[currentRisk] || '#64748B',
                weight: 16,
                opacity: 0.4,
                lineCap: 'round',
              }}
            />
          )
        })
      })}
  </>
)}
                {/* Weather Checkpoint Markers */}
{(
  result.routes.filter(
  route => route.route_id === selectedRoute
)
).map(route =>
  route.checkpoints.map((checkpoint, index) => {
   const hourly = checkpoint.hourly_forecast
const baseIndex = checkpoint.weather?.forecast_index ?? 0

const weatherIndex = Math.min(
  baseIndex + forecastHour,
  (hourly?.time?.length ?? 1) - 1
)

const currentRisk = calculateForecastRisk(
  hourly?.wind_speed?.[weatherIndex],
  hourly?.rain?.[weatherIndex],
  hourly?.snowfall?.[weatherIndex],
  load
)

const riskColor = {
  Low: '#16A34A',
  Moderate: '#EAB308',
  High: '#F97316',
  Severe: '#DC2626',
  'No Travel': '#7F1D1D',
}

    return (
      <CircleMarker
        key={`${route.route_id}-${index}`}
        center={[
          checkpoint.latitude,
          checkpoint.longitude,
        ]}
        radius={7}
        pathOptions={{
          color: '#FFFFFF',
          weight: 2,
          fillColor: riskColor[currentRisk] || '#64748B',
          fillOpacity: 1,
        }}
      >
        <Popup>
          <div className="text-sm">
            <strong>Checkpoint {index + 1}</strong>
            <p>Distance: {checkpoint.distance_miles} miles</p>
            <p>Risk: {checkpoint.risk_level}</p>
            <p>Wind: {checkpoint.weather?.wind_mph ?? 'N/A'} mph</p>
            <p>Rain: {checkpoint.weather?.rain_inches ?? 'N/A'} inches</p>
            <p>Snow: {checkpoint.weather?.snowfall_inches ?? 'N/A'} inches</p>
            <p>
              ETA: {new Date(checkpoint.eta).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </Popup>
      </CircleMarker>
    )
  })
)}
              </MapContainer>
              {/* Weather Heatmap Legend */}
<div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#EAE8E1] bg-white p-4">
  <span className="text-sm font-bold text-[#183B63]">
    Weather Risk:
  </span>

  {[
    { label: 'Low', color: '#16A34A' },
    { label: 'Moderate', color: '#EAB308' },
    { label: 'High', color: '#F97316' },
    { label: 'Severe', color: '#DC2626' },
    { label: 'No Travel', color: '#7F1D1D' },
  ].map(item => (
    <div key={item.label} className="flex items-center gap-2">
      <span
        className="h-3 w-3 rounded-full"
        style={{ backgroundColor: item.color }}
      />
      <span className="text-xs font-medium text-[#52677F]">
        {item.label}
      </span>
    </div>
  ))}
</div>
            </div>
          </section>
        )}

        <footer className="py-8 text-center text-xs text-[#9AA3AE]">
          © 2026 VELTRIX. All rights reserved.
          <p className="mt-2 italic">Predict the Weather. Perfect the Route.</p>
        </footer>
      </main>
    </div>
  )
}

export default App
