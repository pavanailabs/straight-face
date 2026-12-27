import { useRef } from "react";

const STEPS = [
  ["Pick a claim about New York.", "It can be true or a lie. Only you are told which."],
  ["Say it out loud.", "An animal says it on film, in your own voice. Say “um” and it starts to sweat."],
  ["Send your link.", "Your friends watch, then vote: true or a lie. The city’s own records give the answer."],
];

const QUESTIONS = [
  ["Where do I speak?", "On the first screen, tap “Take the stand”. Pick a claim, then tap “Start talking”. The other two games are for listening and voting."],
  ["My microphone isn’t working.", "Tap “Allow” when your browser asks. If you said no before, allow the microphone for this site in your browser’s settings and reload the page. If you opened the link inside another app, such as X or Instagram, open it in Safari or Chrome instead. You can also let the animal read your claim out."],
  ["I can’t hear anything.", "Turn the volume up, and on an iPhone switch off silent mode. If you see “Tap for sound”, tap it."],
  ["How do I play with friends?", "There are two ways. Record a claim and send them your link, whenever you like. Or tap “Play with friends” and share the room code, and everybody votes on the same three animals from their own phone. After that game, each of you can record a claim for the room."],
  ["Does the animal know if I’m lying?", "No. It only hears how you spoke: the “um”s, the long pauses and the restarts. An honest person who hesitates looks guilty, and a smooth liar gets away with it."],
  ["Is the lie detector real?", "It’s a joke. The pauses and “um”s are really measured, but they don’t prove anything."],
  ["Where does the answer come from?", "From New York City’s open data. Your own device runs the query, and you can read it under “See the query”."],
  ["Why did I get a photo and not a film?", "Films cost money to make, so there are only a few each day. The photo still speaks in your voice, and your friends can still vote."],
  ["Who can hear my recording?", "Anyone who has your link. The recording goes to AssemblyAI to be written down and to Hedra to be filmed. Our copies are deleted after three days, or as soon as you tap “Delete my recording”."],
];

/** Opens over whatever is on the screen, so nobody loses a recording or their place in a game. */
export function Help() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="sound-toggle help-button" onClick={() => dialog.current?.showModal()}>Help</button>
      <dialog ref={dialog} className="help" aria-labelledby="help-title" onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div className="help-page">
          <header>
            <h2 id="help-title">How to play</h2>
            <button type="button" className="button" onClick={() => dialog.current?.close()}>Close</button>
          </header>
          <ol className="steps">
            {STEPS.map(([title, text]) => <li key={title}><p><b>{title}</b> {text}</p></li>)}
          </ol>
          <h3>Questions</h3>
          {QUESTIONS.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </dialog>
    </>
  );
}
