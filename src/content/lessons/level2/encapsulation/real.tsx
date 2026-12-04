import styles from './lesson.module.css';

// An illustration, not real output: your page, headers and sizes differ.
const SAMPLE = `General
  Request URL: https://example.com/
  Request Method: GET
  Status Code: 200

Request Headers
  Accept: text/html
  User-Agent: (your browser's name and version)

Response Headers
  Content-Type: text/html
  Content-Length: 1256`;

/** "On your own computer": look at an HTTP header in the browser. */
export function RealComputer() {
  return (
    <>
      <p>
        Only do this on your own device and network. You will look at the header
        your browser sends with a web request. It uses only the developer tools
        built into your browser, and it changes nothing.
      </p>

      <h3>Step 1: open the Network tab</h3>
      <ol className={styles.steps}>
        <li>
          Open <strong>example.com</strong> in your browser.
        </li>
        <li>
          Open the developer tools: press <strong>F12</strong> (Windows and
          Linux) or <strong>Command + Option + I</strong> (macOS). In Safari,
          first turn on its developer features in Settings.
        </li>
        <li>
          Choose the <strong>Network</strong> tab and reload the page.
        </li>
        <li>
          Click the first row, the request for the page itself, and open{' '}
          <strong>Headers</strong>.
        </li>
      </ol>
      <p>Something like this (an illustration, trimmed):</p>
      <pre className={styles.output}>{SAMPLE}</pre>

      <h3>What the lines mean</h3>
      <ul>
        <li>
          <strong>Request Method and Status Code</strong> are part of HTTP. They
          are the application layer&rsquo;s own header, the first wrapper around
          your data.
        </li>
        <li>
          <strong>Request Headers and Response Headers</strong> are more HTTP
          fields. Their names and values vary by browser and by site.
        </li>
        <li>
          <strong>You do not see the TCP, IP or Ethernet headers.</strong> Your
          operating system and your network adapter add them below the browser,
          as the layers did in the simulation, so the tools do not list them.
        </li>
        <li>
          <strong>The sizes in the table are not frame sizes.</strong> The Size
          or Transferred column counts the HTTP message, its headers and its
          body. It leaves out the TCP, IP and Ethernet headers and the check
          value, which add at least 58 bytes to every frame. The exact figures
          depend on your browser and on how many frames the page needs.
        </li>
      </ul>
      <p>
        Close the tools when you are done. You have now seen the top wrapper of
        your own web traffic.
      </p>
    </>
  );
}
