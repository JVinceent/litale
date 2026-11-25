import Card from '../ui/Card';
import PagongMascot from '../assets/PagongMascot';

/** Pagong (in the given mood) and a speech bubble, on a card. */
export default function MascotCard({ message, possibleMessages, mood = 'welcome', className = '' }) {
  return (
    <Card aria-label="Pagong the turtle" className={`flex flex-col items-center ${className}`}>
      <PagongMascot mood={mood} speechBubble={message} bubbleSizeTo={possibleMessages} />
    </Card>
  );
}
