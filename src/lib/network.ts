import * as Network from "expo-network";
import { runWhenOnline } from "@/features/connectivity/offline-action";

export async function hasInternetConnection(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected === true && state.isInternetReachable === true;
  } catch {
    return false;
  }
}

export function runOnlineAction<T>(action: () => Promise<T>): Promise<T> {
  return runWhenOnline(hasInternetConnection, action);
}
