import { combineReducers, configureStore } from '@reduxjs/toolkit';
import {
  FLUSH,
  PAUSE,
  PERSIST,
  persistReducer,
  persistStore,
  PURGE,
  REGISTER,
  REHYDRATE,
} from 'redux-persist';
import type { PersistedState } from 'redux-persist';
import storage from 'redux-persist/es/storage';

// Import the slice file, not the tool's index. The index pulls in views that
// import @config, which would make an import cycle.
import eqReducer from '../tools/eq/slice';
import measureReducer from '../tools/measure/slice';
import roomReducer from '../tools/room/slice';
import rtaReducer from '../tools/rta/slice';
import soundCheckReducer from '../tools/soundcheck/slice';
import splReducer from '../tools/spl/slice';

/**
 * Bump this when the saved state changes shape. The app throws away a store
 * saved under any other version, and every tool starts from its initial
 * state; there are no migrations. Versions 1 to 4 had them, so keep counting up from 5.
 */
const STORE_VERSION = 8;

const persistConfig = {
  key: 'soundlab-store',
  version: STORE_VERSION,
  storage,
  migrate: (state: PersistedState) =>
    Promise.resolve(
      state?._persist.version === STORE_VERSION ? state : undefined,
    ),
};

// One key per tool. A store saved before a tool existed has no key for it,
// and the default reconciler keeps the tool's initial state.
const rootReducer = combineReducers({
  rta: rtaReducer,
  spl: splReducer,
  measure: measureReducer,
  room: roomReducer,
  eq: eqReducer,
  soundcheck: soundCheckReducer,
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
