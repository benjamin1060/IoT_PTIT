import React from 'react';
import styles from './Profile.module.css';
import { BsEnvelope, BsPhone, BsGithub, BsGeoAlt, BsBook } from 'react-icons/bs';

function Profile() {
    return (
        <div className={styles.pageWrapper}>
            <div className={styles.profileCard}>
                <div className={styles.profileHeader}>
                    <img src="/avatar.jpg" alt="User Avatar" className={styles.avatar} />
                    <h2 className={styles.name}>Lâm Quốc Tú</h2>
                    <p className={styles.role}>PTIT</p>
                </div>
                <div className={styles.profileDetails}>
                    <div className={styles.infoRow}>
                        <BsEnvelope className={styles.icon} />
                        <div className={styles.infoText}>
                            <span className={styles.label}>Email</span>
                            <span className={styles.value}>tuq5838@gmail.com</span>
                        </div>
                    </div>
                    <div className={styles.infoRow}>
                        <BsPhone className={styles.icon} />
                        <div className={styles.infoText}>
                            <span className={styles.label}>Phone</span>
                            <span className={styles.value}>0896411503</span>
                        </div>
                    </div>

                    <div className={styles.infoRow}>
                        <BsGithub className={styles.icon} />
                        <div className={styles.infoText}>
                            <span className={styles.label}>GitHub</span>
                            <a className={styles.valueLink} href="https://github.com/benjamin1060/IoT_PTIT" target="_blank" rel="noopener noreferrer">
                                benjamin1060/IoT_PTIT
                            </a>
                        </div>
                    </div>

                    <div className={styles.infoRow}>
                        <BsBook className={styles.icon} />
                        <div className={styles.infoText}>
                            <span className={styles.label}>API Docs</span>
                            <a className={styles.valueLink} href="https://tuq5838-5512160.postman.co/workspace/IOT_PTIT_API~4c68a078-bf52-4f64-9244-32247f110487/collection/49242222-986d64ed-19e7-4df6-a9aa-059348cc294e" target="_blank" rel="noopener noreferrer">
                                Postman API
                            </a>
                        </div>
                    </div>

                    <div className={styles.infoRow}>
                        <BsBook className={styles.icon} />
                        <div className={styles.infoText}>
                            <span className={styles.label}> Report Docs</span>
                            <a className={styles.valueLink} href="https://drive.google.com/file/d/1buNz39U6LN9fSsyy5aJvO8o3cJVE8WKj/view?usp=sharing" target="_blank" rel="noopener noreferrer">
                                PDF document
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Profile;