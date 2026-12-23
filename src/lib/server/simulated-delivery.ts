import type { DeliveryAdapter, DeliveryMessage, DeliveryProviderResult } from './delivery.ts';

// Deterministic demo behavior. Live dispatch is never enabled here.
export const SIMULATED_FAILED_ONCE_DESTINATION = '+639000000702';
export const SIMULATED_UNKNOWN_DESTINATION = '+639000000703';

export function createSimulatedDeliveryAdapter(): DeliveryAdapter {
  return {
    async send(message: DeliveryMessage): Promise<DeliveryProviderResult> {
      if (message.destination === SIMULATED_UNKNOWN_DESTINATION && message.channel === 'sms') {
        return {
          status: 'unknown',
          providerRef: `sim-unknown-${message.notificationId}-${message.attempt}`
        };
      }

      if (
        message.destination === SIMULATED_FAILED_ONCE_DESTINATION &&
        message.channel === 'sms' &&
        message.attempt === 1
      ) {
        return {
          status: 'failed',
          failureCode: 'simulated_provider_timeout'
        };
      }

      return {
        status: 'accepted',
        providerRef: `sim-accepted-${message.notificationId}-${message.attempt}`
      };
    }
  };
}
