export async function pollMeasurement(measurementId: string, token: string): Promise<Record<string, unknown>> {
  const maxRetries = 20;
  const pollInterval = 2000; // 2 seconds

  for (let i = 0; i < maxRetries; i++) {
    const res = await fetch(`https://api.globalping.io/v1/measurements/${measurementId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      throw new Error('Failed to fetch measurement status');
    }

    const data = await res.json();

    if (data.status === 'finished') {
      return data;
    }

    // Wait before polling again
    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  throw new Error('Measurement timed out');
}
