/**
 * Latency Metrics Tracking
 * 
 * Tracks request latency metrics (P50, P95, P99) for API routes and AI execution.
 * Stores metrics in memory for Phase 1 (can be moved to DB later).
 */

export interface LatencyMetric {
  route: string;
  method: string;
  durationMs: number;
  timestamp: number;
  userId?: string;
  statusCode?: number;
}

export interface LatencyStats {
  route: string;
  method: string;
  count: number;
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  avg: number;
  lastUpdated: number;
}

/**
 * In-memory metrics store
 * Maps route+method to array of latency measurements
 */
class MetricsStore {
  private metrics: Map<string, LatencyMetric[]> = new Map();
  private readonly MAX_METRICS_PER_ROUTE = 1000; // Keep last 1000 measurements per route

  /**
   * Record a latency measurement
   */
  record(metric: LatencyMetric): void {
    const key = this.getKey(metric.route, metric.method);
    const measurements = this.metrics.get(key) || [];
    
    measurements.push(metric);
    
    // Keep only the most recent measurements
    if (measurements.length > this.MAX_METRICS_PER_ROUTE) {
      measurements.shift();
    }
    
    this.metrics.set(key, measurements);
  }

  /**
   * Calculate percentile from sorted array
   */
  private calculatePercentile(sortedValues: number[], percentile: number): number {
    if (sortedValues.length === 0) return 0;
    
    const index = Math.ceil((percentile / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, index)];
  }

  /**
   * Get statistics for a specific route
   */
  getStats(route: string, method: string): LatencyStats | null {
    const key = this.getKey(route, method);
    const measurements = this.metrics.get(key);
    
    if (!measurements || measurements.length === 0) {
      return null;
    }
    
    const durations = measurements.map(m => m.durationMs).sort((a, b) => a - b);
    const sum = durations.reduce((acc, val) => acc + val, 0);
    
    return {
      route,
      method,
      count: measurements.length,
      p50: this.calculatePercentile(durations, 50),
      p95: this.calculatePercentile(durations, 95),
      p99: this.calculatePercentile(durations, 99),
      min: durations[0],
      max: durations[durations.length - 1],
      avg: Math.round(sum / durations.length),
      lastUpdated: Date.now(),
    };
  }

  /**
   * Get all statistics
   */
  getAllStats(): LatencyStats[] {
    const stats: LatencyStats[] = [];
    
    for (const [key, measurements] of this.metrics.entries()) {
      if (measurements.length === 0) continue;
      
      const [route, method] = key.split('::');
      const routeStats = this.getStats(route, method);
      
      if (routeStats) {
        stats.push(routeStats);
      }
    }
    
    return stats.sort((a, b) => b.count - a.count);
  }

  /**
   * Get AI execution metrics specifically
   */
  getAiStats(): LatencyStats[] {
    return this.getAllStats().filter(stat => 
      stat.route.includes('/api/chat') || 
      stat.route.includes('ai-execution')
    );
  }

  /**
   * Clear all metrics (useful for testing)
   */
  clear(): void {
    this.metrics.clear();
  }

  /**
   * Get metrics for a time window
   */
  getMetricsInWindow(route: string, method: string, windowMs: number): LatencyMetric[] {
    const key = this.getKey(route, method);
    const measurements = this.metrics.get(key) || [];
    const cutoff = Date.now() - windowMs;
    
    return measurements.filter(m => m.timestamp >= cutoff);
  }

  private getKey(route: string, method: string): string {
    return `${route}::${method}`;
  }
}

// Singleton instance
const metricsStore = new MetricsStore();

/**
 * Record a latency measurement
 */
export function recordLatency(params: {
  route: string;
  method: string;
  durationMs: number;
  userId?: string;
  statusCode?: number;
}): void {
  metricsStore.record({
    route: params.route,
    method: params.method,
    durationMs: params.durationMs,
    timestamp: Date.now(),
    userId: params.userId,
    statusCode: params.statusCode,
  });
}

/**
 * Get latency statistics for a specific route
 */
export function getLatencyStats(route: string, method: string): LatencyStats | null {
  return metricsStore.getStats(route, method);
}

/**
 * Get all latency statistics
 */
export function getAllLatencyStats(): LatencyStats[] {
  return metricsStore.getAllStats();
}

/**
 * Get AI execution latency statistics
 */
export function getAiLatencyStats(): LatencyStats[] {
  return metricsStore.getAiStats();
}

/**
 * Clear all metrics (for testing)
 */
export function clearMetrics(): void {
  metricsStore.clear();
}

/**
 * Helper to track request timing
 */
export function createLatencyTracker(route: string, method: string) {
  const startTime = Date.now();
  
  return {
    end: (userId?: string, statusCode?: number) => {
      const durationMs = Date.now() - startTime;
      recordLatency({
        route,
        method,
        durationMs,
        userId,
        statusCode,
      });
      return durationMs;
    },
  };
}
