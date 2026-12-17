import { versionArt } from './gameArt';
import type { MapVersion } from './types';

/** HeartGold | SoulSilver: picks which version's encounters show, each with its box art. Nothing for a single-version map. */
export function VersionSwitch({
  versions,
  value,
  onChange,
}: {
  versions: MapVersion[];
  value: string;
  onChange: (version: string) => void;
}) {
  if (versions.length < 2) return null;
  return (
    <div className="public-versions" role="group" aria-label="Version">
      {versions.map((v) => (
        <button
          key={v.name}
          type="button"
          className="public-version"
          aria-pressed={v.name === value}
          onClick={() => onChange(v.name)}
        >
          <img src={versionArt(v.name)} alt="" width={36} height={36} />
          <span>{v.label}</span>
        </button>
      ))}
    </div>
  );
}
