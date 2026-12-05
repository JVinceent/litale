import { formatTime, formatTimeSpoken } from '../../utils/formatTime';

const STATUS_COPY = {
  idle: 'Toto is ready to listen…',
  recording: 'Toto is listening…',
  paused: 'Toto is waiting for you…',
  unsaved: 'Not saved yet.',
};

export default function RecordingStatus({ status, elapsedSeconds }) {
  return (
    <p className="text-center text-xl font-medium text-litale-ink">
      {STATUS_COPY[status]}{' '}
      <span
        role="timer"
        aria-label={`Recording time ${formatTimeSpoken(elapsedSeconds)}`}
        className="ml-1 font-semibold tabular-nums text-litale-forest"
      >
        {formatTime(elapsedSeconds)}
      </span>
    </p>
  );
}
