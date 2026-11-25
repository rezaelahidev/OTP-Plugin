import { __ } from '@wordpress/i18n';
import { TAB_DEFINITIONS } from '../tabs';

type SectionPanelsProps = {
	activeTabId: string;
};

export function SectionPanels( { activeTabId }: SectionPanelsProps ) {
	return TAB_DEFINITIONS.map( ( tab ) => (
		<section
			aria-labelledby={ `otp-tab-${ tab.id }` }
			className="otp-app__panel"
			hidden={ activeTabId !== tab.id }
			id={ `otp-panel-${ tab.id }` }
			key={ tab.id }
			role="tabpanel"
			tabIndex={ 0 }
		>
			<div className="otp-app__panel-heading">
				<h2>{ tab.label }</h2>
				<p>{ tab.description }</p>
			</div>

			<div className="otp-app__notice" role="note">
				<span className="otp-app__notice-icon" aria-hidden="true">
					i
				</span>
				<p>
					{ __(
						'Preview only: settings are not saved and no messages or external actions are performed.',
						'melipayamak-otp'
					) }
				</p>
			</div>

			{ tab.sections.map( ( section ) => (
				<section className="otp-app__checklist" key={ section.heading }>
					<h3>{ section.heading }</h3>
					<ul>
						{ section.items.map( ( item ) => (
							<li key={ item }>{ item }</li>
						) ) }
					</ul>
				</section>
			) ) }
		</section>
	) );
}
