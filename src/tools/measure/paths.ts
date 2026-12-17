export const MEASURE_PATH = '/measure';

export const measurePath = (page?: string): string =>
  page ? `${MEASURE_PATH}/${page}` : MEASURE_PATH;
