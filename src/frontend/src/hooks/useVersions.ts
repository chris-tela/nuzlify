import { useQuery } from '@tanstack/react-query';
import { getVersions, getVersion } from '../services/versionService';
import { queryKeys } from './queryKeys';

export const useVersions = () => {
  return useQuery({
    queryKey: queryKeys.versions,
    queryFn: () => getVersions(),
  });
};

export const useVersion = (versionName: string | null) => {
  return useQuery({
    queryKey: versionName ? queryKeys.version(versionName) : ['versions', 'disabled'],
    queryFn: () => getVersion(versionName!),
    enabled: !!versionName,
  });
};

