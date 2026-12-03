import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 7: more than one switch. */
export function MoreThanOneSwitch() {
  return (
    <>
      <p>
        An office or a school has more switches than ports on any one box. You
        join them with cables between switches. Each switch then learns on its
        own, with exactly the same rules.
      </p>
      <p>
        Picture PC1 on Switch1 and PC2 on Switch2, with one cable joining the
        two switches. PC1 sends a frame for PC2. Switch1 does not know PC2, so
        it floods, and one copy goes along the cable to Switch2. Switch2 learns
        that PC1 is on the port that leads to Switch1, and floods the frame to
        its own computers. When PC2 replies, Switch2 learns PC2 and Switch1
        learns that PC2 is reachable through the cable to Switch2.
      </p>
      <p>
        Notice what is in Switch1&rsquo;s table: PC2 sits on the port of the
        cable to Switch2. A port on a switch can lead to many addresses, not
        only one. A cable to another switch may have dozens of devices behind
        it, and every one of them gets a row pointing at that port.
      </p>

      <h3>The danger of loops</h3>
      <p>
        Suppose someone joins three switches in a triangle, to make the network
        more reliable. Now a frame can go round the triangle. A broadcast is
        flooded out of every port, so each switch passes a copy on to the next,
        and the copies never stop. They multiply, because each switch also
        floods them to everyone else. This is a{' '}
        <Term id="broadcast-storm">broadcast storm</Term>. It can fill every
        link and make the network unusable within seconds.
      </p>
      <p>
        An Ethernet frame has no counter that makes it expire, unlike an IP
        packet, so nothing in the frame itself stops a loop. Real networks
        prevent it with a protocol called spanning tree, which switches use to
        switch off some links until the network is a tree with no loops. The
        spare links wake up if another link fails. Level 4 covers spanning tree
        and VLANs.
      </p>
      <p>
        The simulator in this course gives every frame a limit. If you build a
        loop of switches in a builder lab, it stops the frame and tells you that
        it was looping.
      </p>
      <div className={styles.note}>
        <p>
          <strong>For now:</strong> do not cable switches in a ring in the lab
          and expect a working network. Chain them or hang them off one switch,
          as a tree.
        </p>
      </div>
    </>
  );
}

/** Go deeper: layer 3 switches. */
export function LayerThreeDeeper() {
  return (
    <>
      <p>
        You will see products called layer 3 switches. They are switches that
        can also route: besides the table of MAC addresses, they have a table of
        IP networks, and they can pass packets from one network to another at
        switch speeds. They are used in company networks, between the VLANs you
        will meet in Level 4.
      </p>
      <p>
        The switch in this lesson is a plain layer 2 switch. It looks only at
        MAC addresses and never opens the packet inside the frame. Routing is
        the subject of Level 3.
      </p>
    </>
  );
}
