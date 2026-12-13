import {
  motion,
  useScroll,
  useTransform,
  useVelocity,
  useSpring,
  useReducedMotion,
} from 'framer-motion';

interface Props {
  items: string[];
  /** Between the words; a small plain dot unless given. */
  separator?: string;
  onItemChange?: (index: number, value: string) => void;
}

export const Marquee = ({ items, separator, onItemChange }: Props) => {
  // Triple the items to ensure there is always enough content to scroll infinitely without gap
  const tripled = [...items, ...items, ...items];
  const reduce = useReducedMotion();

  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping: 50, stiffness: 400 });
  const skew = useTransform(smoothVelocity, [-1500, 0, 1500], [-5, 0, 5]);

  if (!items || items.length === 0) return null;

  return (
    // A black band across the page at a slight angle, with the trip's words drifting by.
    <div className="relative w-full overflow-hidden py-4 md:py-6">
      <div
        className="ribbon relative overflow-hidden -mx-3 py-2.5 md:py-3 -rotate-1"
      >
        <motion.div
          className="will-change-transform"
          style={reduce ? undefined : { skewX: skew }}
        >
          <div className="flex whitespace-nowrap animate-marquee w-max">
            {tripled.map((item, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-5 px-2.5 font-display text-sm sm:text-base md:text-lg"
              >
                <span
                  contentEditable={Boolean(onItemChange)}
                  suppressContentEditableWarning
                  className={onItemChange ? 'cursor-text rounded px-1 outline-none focus:bg-white/10' : undefined}
                  onBlur={onItemChange ? (event) => onItemChange(idx % items.length, event.currentTarget.textContent || '') : undefined}
                  title={onItemChange ? 'Click to edit' : undefined}
                >{item}</span>
                {separator
                  ? <span aria-hidden="true" style={{ color: 'var(--ribbon-dot)' }}>{separator}</span>
                  : <span aria-hidden="true" className="ribbon-dot" />}
              </span>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
