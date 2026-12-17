import { combineReducers, configureStore } from '@reduxjs/toolkit';
import {
  createMigrate,
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from 'redux-persist';
import type { MigrationManifest, PersistedState } from 'redux-persist';
import storage from 'redux-persist/es/storage';

// Import the slice file, not the tool's index. The index pulls in views that
// import @config, which would make an import cycle.
import { RESOLUTIONS } from '../tools/rta/dsp/bands';
import { DEFAULT_SIGNAL } from '../tools/rta/dsp/signals';
import { toBaseLevels } from '../tools/rta/levels';
import type { IRtaState } from '../tools/rta/interfaces';
import measureReducer from '../tools/measure/slice';
import roomReducer from '../tools/room/slice';
import rtaReducer from '../tools/rta/slice';
import splReducer from '../tools/spl/slice';

const migrations: MigrationManifest = {
  /**
   * Version 2 briefly stored 1/96-octave snapshots and allowed a 1/96
   * resolution; version 3 is back to 1/48. Snapshots of either size come out
   * at 1/48, and a 1/96 resolution becomes 1/48.
   */
  3: (state) => {
    const rta = (state as { rta?: IRtaState } | undefined)?.rta;
    if (!state || !rta) return state;
    const snapshots = (rta.snapshots ?? []).flatMap((snapshot) => {
      const levels = toBaseLevels(snapshot.levels);
      return levels ? [{ ...snapshot, levels }] : [];
    });
    const analyzer = rta.analyzer && {
      ...rta.analyzer,
      resolution: RESOLUTIONS.includes(rta.analyzer.resolution)
        ? rta.analyzer.resolution
        : 48,
    };
    return { ...state, rta: { ...rta, analyzer, snapshots } } as PersistedState;
  },
  /**
   * Version 4 renames the pink noise settings to `signal`. Band, channel and
   * level carry over, and the new fields take their defaults.
   */
  4: (state) => {
    const rta = (state as { rta?: IRtaState & { noise?: object } } | undefined)
      ?.rta;
    if (!state || !rta) return state;
    const { noise, ...rest } = rta;
    const signal = { ...DEFAULT_SIGNAL, ...noise, ...rest.signal };
    return { ...state, rta: { ...rest, signal } } as PersistedState;
  },
};

const persistConfig = {
  key: 'soundlab-store',
  version: 4,
  storage,
  migrate: createMigrate(migrations, { debug: false }),
};

// One key per tool. A store saved before a tool existed has no key for it,
// and the default reconciler keeps the tool's initial state.
const rootReducer = combineReducers({
  rta: rtaReducer,
  spl: splReducer,
  measure: measureReducer,
  room: roomReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
  devTools: import.meta.env.DEV,
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
