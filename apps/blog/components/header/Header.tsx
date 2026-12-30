import Link from 'next/link';
import {
  Button,
  buttonVariants,
  Drawer,
  DropdownMenu,
  Icon,
  Popover,
} from 'ui';
import { localizedPath } from '../../i18n/localizedPath';
import { getLocale } from '../../i18n/requestLocale';
import { getTranslations } from '../../i18n/translations';
import { Category, getCategoryDisplayName } from '../../modules/post/domain';
import { CompanyLogo } from '../company-logo/CompanyLogo';
import { Search } from '../search/Search';
import { Sidebar } from '../sidebar/Sidebar';

import { MotionHeader } from './MotionHeader';

export async function Header() {
  const locale = await getLocale();
  const translations = await getTranslations();

  return (
    <MotionHeader>
      <div className="col-start-2 -col-end-2 flex place-items-center h-full">
        <div className="mx-auto w-full md:w-[45rem] xl:w-[80rem]">
          <div className="flex items-center justify-between">
            <div>
              <Link
                href={localizedPath(locale, '/')}
                data-gtm="header_click_home"
              >
                <span className="sr-only">Home</span>
                <CompanyLogo className="text-base-black hover:opacity-90" />
              </Link>
            </div>
            <div className="hidden xl:block">
              <nav>
                <ul className="flex items-center gap-x-4">
                  <li>
                    <Link
                      href={localizedPath(
                        locale,
                        `/category/${Category.ENGINEERING}`
                      )}
                      className={buttonVariants({
                        color: 'dark',
                        variant: 'ghost',
                        className: '!font-normal',
                      })}
                      data-gtm="header_click_engineering"
                    >
                      {getCategoryDisplayName(Category.ENGINEERING)}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={localizedPath(
                        locale,
                        `/category/${Category.DESIGN}`
                      )}
                      className={buttonVariants({
                        color: 'dark',
                        variant: 'ghost',
                        className: '!font-normal',
                      })}
                      data-gtm="header_click_design"
                    >
                      {getCategoryDisplayName(Category.DESIGN)}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={localizedPath(
                        locale,
                        `/category/${Category.DATA_SCIENCE}`
                      )}
                      className={buttonVariants({
                        color: 'dark',
                        variant: 'ghost',
                        className: '!font-normal',
                      })}
                      data-gtm="header_click_data_science"
                    >
                      {getCategoryDisplayName(Category.DATA_SCIENCE)}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={localizedPath(
                        locale,
                        `/category/${Category.LIFE_STYLE}`
                      )}
                      className={buttonVariants({
                        color: 'dark',
                        variant: 'ghost',
                        className: '!font-normal',
                      })}
                      data-gtm="header_click_life_style"
                    >
                      {getCategoryDisplayName(Category.LIFE_STYLE)}
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>
            <div className="hidden xl:flex items-center gap-x-4">
              <Link
                href={localizedPath(locale, '/concept')}
                className={buttonVariants({
                  color: 'dark',
                  variant: 'ghost',
                  className: '!font-normal',
                })}
                data-gtm="header_click_concept"
              >
                Concept
              </Link>
              <Link
                href={localizedPath(locale, '/contact')}
                className={buttonVariants({
                  color: 'dark',
                  variant: 'ghost',
                  className: '!font-normal',
                })}
                data-gtm="header_click_contact"
              >
                Contact
              </Link>
              <Popover>
                <Popover.Trigger
                  render={
                    <Button
                      aria-label={translations.navigation.openSearch}
                      color="dark"
                      variant="ghost"
                      className="pointer-events-auto"
                      data-gtm="header_click_search"
                    >
                      <Icon name="magnifying-glass" width={20} height={20} />
                    </Button>
                  }
                />
                <Popover.Positioner align="end">
                  <Popover.Popup>
                    <Search />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover>
            </div>
            <div className="flex xl:hidden items-center gap-x-spacious">
              <DropdownMenu>
                <DropdownMenu.Trigger
                  render={
                    <Button
                      aria-label={translations.navigation.openMenu}
                      color="dark"
                      size="icon"
                      variant="ghost"
                      className="pointer-events-auto"
                      data-gtm="header_click_menu"
                    >
                      <Icon name="inbox-stack" />
                    </Button>
                  }
                />
                <DropdownMenu.Positioner>
                  <DropdownMenu.Popup>
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(
                            locale,
                            `/category/${Category.ENGINEERING}`
                          )}
                          data-gtm="header_click_engineering"
                        >
                          {getCategoryDisplayName(Category.ENGINEERING)}
                        </Link>
                      }
                    />
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(
                            locale,
                            `/category/${Category.DESIGN}`
                          )}
                          data-gtm="header_click_design"
                        >
                          {getCategoryDisplayName(Category.DESIGN)}
                        </Link>
                      }
                    />
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(
                            locale,
                            `/category/${Category.DATA_SCIENCE}`
                          )}
                          data-gtm="header_click_data_science"
                        >
                          {getCategoryDisplayName(Category.DATA_SCIENCE)}
                        </Link>
                      }
                    />
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(
                            locale,
                            `/category/${Category.LIFE_STYLE}`
                          )}
                          data-gtm="header_click_life_style"
                        >
                          {getCategoryDisplayName(Category.LIFE_STYLE)}
                        </Link>
                      }
                    />
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(locale, '/concept')}
                          data-gtm="header_click_concept"
                        >
                          Concept
                        </Link>
                      }
                    />
                    <DropdownMenu.Item
                      render={
                        <Link
                          href={localizedPath(locale, '/contact')}
                          data-gtm="header_click_contact"
                        >
                          Contact
                        </Link>
                      }
                    />
                  </DropdownMenu.Popup>
                </DropdownMenu.Positioner>
              </DropdownMenu>
              <Drawer
                trigger={
                  <Button
                    aria-label={translations.navigation.openSidebar}
                    color="dark"
                    size="icon"
                    variant="ghost"
                    data-gtm="header_click_sidebar"
                  >
                    <Icon name="bars-3" />
                  </Button>
                }
                mainContent={<Sidebar />}
              />
            </div>
          </div>
        </div>
      </div>
    </MotionHeader>
  );
}
