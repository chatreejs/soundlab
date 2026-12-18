/** The speaker calibration tool has the analyzer, target and snapshots */
export const CALIBRATION_TOOL_PATH = '/monitor-calibration';

export type RtaPage = 'target' | 'snapshots';

/** The URL of a monitor calibration page, or of its analyzer when no page is given */
export const rtaPath = (page?: RtaPage): string =>
  page ? `${CALIBRATION_TOOL_PATH}/${page}` : CALIBRATION_TOOL_PATH;
