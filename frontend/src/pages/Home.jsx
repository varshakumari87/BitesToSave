
import { Link } from "react-router-dom";
import "./Home.css";

function Home() {
    return (
        <div className="home-page">

            {/* NAVIGATION */}
            <header className="home-navbar">
                <Link to="/" className="home-logo">
                    <span className="home-logo-mark">B</span>
                    <span>Bites<span>ToSave</span></span>
                </Link>

                <nav className="home-nav-links">
                    <a href="#about">Our Mission</a>
                    <a href="#how-it-works">How It Works</a>
                </nav>

                <div className="home-nav-actions">
                    <Link to="/login" className="home-login">
                        Log in
                    </Link>
                    <Link to="/register" className="home-register">
                        Join BitesToSave <span>↗</span>
                    </Link>
                </div>
            </header>

            <main>
                {/* HERO */}
                <section className="home-hero">
                    <div className="home-hero-content">
                        <div className="home-eyebrow">
                            <span className="home-eyebrow-dot" />
                            GOOD FOOD SHOULD NEVER GO TO WASTE
                        </div>

                        <h1>
                            A little less
                            <br />
                            waste. A lot
                            <br />
                            <span>more good.</span>
                        </h1>

                        <p className="home-hero-description">
                            Every day, good food goes uneaten.
                            We're bringing restaurants, NGOs and
                            communities together to give it a better
                            destination.
                        </p>

                        <div className="home-hero-buttons">
                            <Link to="/register" className="home-primary-btn">
                                Be part of the change <span>↗</span>
                            </Link>

                            <a href="#how-it-works" className="home-secondary-btn">
                                Discover how it works <span>↓</span>
                            </a>
                        </div>

                        <div className="home-hero-bottom">
                            <span className="home-hero-line" />
                            <span>GOOD FOOD. GREATER GOOD.</span>
                        </div>
                    </div>

                    <div className="home-hero-visual">
                        <div className="home-hero-image">
                            <img
                                src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85"
                                alt="Fresh, colorful bowl of healthy food"
                            />
                        </div>

                        <div className="home-image-label">
                            <span className="home-label-dot" />
                            A second chance for good food
                        </div>

                        <div className="home-image-note">
                            <span className="home-note-symbol">↗</span>
                            <div>
                                <strong>Food has value.</strong>
                                <span>Let's make it count.</span>
                            </div>
                        </div>

                        <span className="home-visual-index">01 / 03</span>
                    </div>
                </section>

                {/* INTRO STRIP */}
                <section className="home-intro-strip">
                    <p>
                        RESCUE FOOD <span>✳</span> SUPPORT COMMUNITIES
                        <span>✳</span> MAKE EVERY MEAL MATTER
                    </p>
                </section>

                {/* MISSION */}
                <section className="home-about" id="about">
                    <div className="home-about-heading">
                        <div className="home-section-label">
                            <span>01</span> / WHY WE EXIST
                        </div>

                        <h2>
                            Good food deserves
                            <br />
                            <span>another chance.</span>
                        </h2>
                    </div>

                    <div className="home-about-content">
                        <p>
                            A surplus meal shouldn't become wasted food.
                            BitesToSave creates a connection between
                            food businesses and the people who can
                            benefit from what they have to offer.
                        </p>

                        <Link to="/register" className="home-text-link">
                            Be part of our mission <span>↗</span>
                        </Link>
                    </div>

                    <div className="home-feature-grid">
                        <article className="home-feature-card home-feature-one">
                            <div className="home-feature-top">
                                <span>01</span>
                                <span className="home-feature-symbol">↗</span>
                            </div>
                            <div className="home-feature-icon">01</div>
                            <h3>Less food waste.</h3>
                            <p>
                                Give perfectly good surplus food a
                                destination instead of letting it go
                                to waste.
                            </p>
                        </article>

                        <article className="home-feature-card home-feature-two">
                            <div className="home-feature-top">
                                <span>02</span>
                                <span className="home-feature-symbol">↗</span>
                            </div>
                            <div className="home-feature-icon">02</div>
                            <h3>Stronger communities.</h3>
                            <p>
                                Help restaurants and NGOs connect
                                through meaningful food donations.
                            </p>
                        </article>

                        <article className="home-feature-card home-feature-three">
                            <div className="home-feature-top">
                                <span>03</span>
                                <span className="home-feature-symbol">↗</span>
                            </div>
                            <div className="home-feature-icon">03</div>
                            <h3>Food for everyone.</h3>
                            <p>
                                Make surplus food more accessible
                                through affordable discounted listings.
                            </p>
                        </article>
                    </div>
                </section>

                {/* IMAGE BANNER */}
                <section className="home-image-banner">
                    <img
                        src="https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1800&q=85"
                        alt="Fresh ingredients and vegetables arranged on a table"
                    />
                    <div className="home-banner-overlay">
                        <span>OUR BELIEF</span>
                        <h2>
                            The best kind of
                            <br />
                            waste is no waste.
                        </h2>
                    </div>
                </section>

                {/* HOW IT WORKS */}
                <section className="home-how" id="how-it-works">
                    <div className="home-how-heading">
                        <div>
                            <div className="home-section-label">
                                <span>02</span> / THE PROCESS
                            </div>
                            <h2>
                                Simple steps.
                                <br />
                                <span>Real impact.</span>
                            </h2>
                        </div>

                        <p>
                            Turning surplus food into something
                            meaningful takes just a few simple steps.
                        </p>
                    </div>

                    <div className="home-steps">
                        <article className="home-step">
                            <span className="home-step-number">01</span>
                            <div className="home-step-content">
                                <span className="home-step-tag">FOR RESTAURANTS</span>
                                <h3>List surplus food</h3>
                                <p>
                                    Restaurants add available food
                                    for donation or discounted sale.
                                </p>
                            </div>
                            <span className="home-step-arrow">↗</span>
                        </article>

                        <article className="home-step">
                            <span className="home-step-number">02</span>
                            <div className="home-step-content">
                                <span className="home-step-tag">FOR NGOs & CUSTOMERS</span>
                                <h3>Discover and request</h3>
                                <p>
                                    NGOs can request donations while
                                    customers discover affordable food.
                                </p>
                            </div>
                            <span className="home-step-arrow">↗</span>
                        </article>

                        <article className="home-step">
                            <span className="home-step-number">03</span>
                            <div className="home-step-content">
                                <span className="home-step-tag">FOR EVERYONE</span>
                                <h3>Make food matter</h3>
                                <p>
                                    Surplus food finds a purpose
                                    instead of going to waste.
                                </p>
                            </div>
                            <span className="home-step-arrow">↗</span>
                        </article>
                    </div>
                </section>

                {/* CTA */}
                <section className="home-cta">
                    <div className="home-cta-content">
                        <span>03 / YOUR TURN</span>
                        <h2>
                            Let's make
                            <br />
                            <em>good things happen.</em>
                        </h2>
                        <p>
                            One listing. One connection. One meal at a time.
                            Be a part of a better food future.
                        </p>

                        <Link to="/register" className="home-cta-button">
                            Get started with BitesToSave <span>↗</span>
                        </Link>
                    </div>

                    <div className="home-cta-decoration">B.</div>
                </section>
            </main>

            {/* FOOTER */}
            <footer className="home-footer">
                <Link to="/" className="home-logo">
                    <span className="home-logo-mark">B</span>
                    <span>Bites<span>ToSave</span></span>
                </Link>

                <p>GOOD FOOD. GREATER GOOD.</p>

                <div className="home-footer-links">
                    <a href="#about">Our Mission</a>
                    <a href="#how-it-works">How It Works</a>
                    <Link to="/login">Login</Link>
                </div>

                <small>
                    © {new Date().getFullYear()} BitesToSave. All rights reserved.
                </small>
            </footer>
        </div>
    );
}

export default Home;
