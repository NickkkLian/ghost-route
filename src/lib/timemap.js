/**
 * Where the ghost should be when main is at mainTime.
 * @param {{mainTime: number, mainStart: number, ghostStart: number, speedRatio: number, ghostDuration: number, holdLast: boolean, showBeforeStart: boolean}} p
 * @returns {{time: number, visible: boolean}}
 */
export function ghostTimeAt(p) {
  const { mainTime, mainStart, ghostStart, speedRatio, ghostDuration, holdLast, showBeforeStart } = p;
  
  // Calculate elapsed time since main start
  const elapsed = mainTime - mainStart;
  
  // Calculate ghost time
  let time = ghostStart + elapsed * speedRatio;
  
  // Clamp to [0, ghostDuration]
  time = Math.max(0, Math.min(time, ghostDuration));
  
  // Determine visibility
  let visible = true;
  
  // Before main start
  if (mainTime < mainStart) {
    visible = showBeforeStart;
    time = ghostStart;
  }
  // After ghost ends
  else if (time >= ghostDuration) {
    time = ghostDuration;
    visible = holdLast;
  }
  
  return { time, visible };
}
